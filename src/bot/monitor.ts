import { Client } from 'discord.js';
import * as puppeteer from 'puppeteer-core';
import { MonitorConfig, PokemonProduct, ProductHistory, UIProduct } from './types';
import * as api from './api';
import * as browserModule from './browser';
import { sendDiscordNotification, initDiscordClient } from './discord';

// Check if we're in a Node.js environment
const isNodeEnvironment = typeof process !== 'undefined' && 
  process.versions != null && 
  process.versions.node != null;

// In-memory storage for product history
const productsHistory: Map<string, ProductHistory> = new Map();

// Default configuration
const defaultConfig: MonitorConfig = {
  checkIntervalMinutes: 30,
  notifyOnPriceChange: true,
  notifyOnAvailabilityChange: true,
  priceChangeThreshold: 5, // 5% price change triggers notification
};

// Active monitoring configuration
let activeConfig: MonitorConfig = { ...defaultConfig };

/**
 * Set monitoring configuration
 */
export const setMonitorConfig = (config: Partial<MonitorConfig>): void => {
  activeConfig = { ...activeConfig, ...config };
};

/**
 * Main monitoring function that combines API and browser approaches
 */
export const monitorPokemonProducts = async (): Promise<void> => {
  // Skip if not in Node.js environment
  if (!isNodeEnvironment) {
    console.log('Skipping product monitoring in non-Node.js environment');
    return;
  }
  
  console.log('Starting Pokemon product monitoring...');

  // Initialize Discord client
  const discordClient = await initDiscordClient();

  try {
    // Check if we're in debug mode
    const isDebugMode = process.env.DEBUG === 'true';
    
    if (isDebugMode) {
      console.log('DEBUG MODE: Using mock data directly');
      // Use mock data directly in debug mode
      const products = await api.fetchAllPokemonProducts();
      await processProductChanges(products, discordClient);
      console.log('Monitoring completed successfully with mock data');
      return;
    }
    
    // If not in debug mode, proceed with regular authentication flow
    // First try direct API approach to fetch all products
    let products: PokemonProduct[] = [];
    let authenticated = false;
    
    try {
      console.log('Attempting to authenticate and fetch products via API...');
      authenticated = await api.authenticateWithApi();
      
      if (authenticated) {
        products = await api.fetchAllPokemonProducts();
        console.log(`Fetched ${products.length} products via direct API`);
      } else {
        console.log('Direct API authentication failed, falling back to browser...');
      }
    } catch (apiError) {
      console.error('Direct API approach failed:', apiError);
      console.log('Falling back to browser authentication...');
    }
    
    // If API approach failed, try browser approach
    if (!authenticated || products.length === 0) {
      try {
        // Initialize browser and login
        console.log('Initializing browser...');
        const { page, browser } = await browserModule.initBrowser();
        console.log('Browser initialized and logged in');
        
        try {
          console.log('Fetching products via API after browser authentication...');
          products = await api.fetchAllPokemonProducts();
          console.log(`Fetched ${products.length} products via API after browser auth`);
        } catch (apiAfterBrowserError) {
          console.error('API approach after browser auth failed, using browser for extraction:', apiAfterBrowserError);
          
          // Fallback to full browser approach for extraction
          console.log('Extracting product URLs via browser...');
          const productUrls = await browserModule.extractPokemonProductUrls(page);
          console.log(`Found ${productUrls.length} product URLs`);
          
          // Check each product for availability
          products = await checkProductsViaBrowser(page, productUrls);
        }
        
        // Close browser
        await browser.close();
        console.log('Browser closed');
      } catch (browserError) {
        console.error('Browser approach also failed:', browserError);
        throw new Error('Both API and browser approaches failed');
      }
    }

    // Process and check for changes
    await processProductChanges(products, discordClient);

    console.log('Monitoring completed successfully');
  } catch (error) {
    console.error('Error during monitoring:', error);
    await sendDiscordNotification(
      discordClient,
      '❌ Error during Pokemon product monitoring. Check the logs for details.'
    );
  } finally {
    // Destroy Discord client
    if (discordClient) {
      discordClient.destroy();
    }
  }
};

/**
 * Check products using the browser approach
 */
const checkProductsViaBrowser = async (
  page: puppeteer.Page,
  productUrls: string[]
): Promise<PokemonProduct[]> => {
  const products: PokemonProduct[] = [];

  for (const url of productUrls) {
    try {
      console.log(`Checking product at ${url}`);
      const { available, price } = await browserModule.checkProductAvailability(page, url);

      // Extract product ID from URL
      const productId = url.split('/p')[0].split('/').pop() || '';

      // Extract product name from page title
      const title = await page.title();
      const productName = title.split('|')[0].trim();

      products.push({
        productId,
        productName,
        description: '',
        link: url,
        linkText: productId,
        brand: 'Copag',
        categories: ['Pokémon'],
        items: [],
        isAvailable: available,
        price,
        imageUrl: ''
      });

      // Add a small delay to avoid overloading the server
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`Error checking product at ${url}:`, error);
    }
  }

  return products;
};

/**
 * Process product changes and send notifications
 */
const processProductChanges = async (
  products: PokemonProduct[],
  discordClient: Client | null
): Promise<void> => {
  const now = new Date();
  const changes: string[] = [];

  // Iterate through all products
  for (const product of products) {
    const productId = product.productId;
    const previousState = productsHistory.get(productId);

    // For products newly added to our tracking system
    if (!previousState) {
      // Create new history entry
      productsHistory.set(productId, {
        productId,
        productName: product.productName,
        lastChecked: now,
        isAvailable: product.isAvailable,
        price: product.price,
        link: product.link,
        imageUrl: product.imageUrl,
        priceHistory: [{ date: now, price: product.price }],
        availabilityHistory: [{ date: now, available: product.isAvailable }]
      });

      // Notify if product is available
      if (product.isAvailable && activeConfig.notifyOnAvailabilityChange) {
        const message = `🆕 **${product.productName}** foi detectado e está disponível para compra!\nPreço: R$ ${product.price.toFixed(2)}\nLink: https://www.b2b.copagloja.com.br${product.link}`;
        changes.push(message);
        
        // Also send detailed notification with product image
        if (discordClient) {
          await sendDiscordNotification(
            discordClient, 
            message, 
            {
              productId: product.productId,
              productName: product.productName,
              price: product.price,
              isAvailable: product.isAvailable,
              link: `https://www.b2b.copagloja.com.br${product.link}`,
              imageUrl: product.imageUrl
            }
          );
        }
      }
      continue;
    }

    // Update last checked time and product details
    previousState.lastChecked = now;
    previousState.productName = product.productName;
    previousState.link = product.link;
    previousState.imageUrl = product.imageUrl; // Make sure we update the image URL

    // Check for availability changes
    if (previousState.isAvailable !== product.isAvailable && activeConfig.notifyOnAvailabilityChange) {
      previousState.isAvailable = product.isAvailable;
      previousState.availabilityHistory.push({ date: now, available: product.isAvailable });

      if (product.isAvailable) {
        const message = `🎉 **${product.productName}** está novamente disponível para compra!\nPreço: R$ ${product.price.toFixed(2)}\nLink: https://www.b2b.copagloja.com.br${product.link}`;
        changes.push(message);
      } else {
        const message = `⚠️ **${product.productName}** não está mais disponível.`;
        changes.push(message);
      }
    }

    // Check for price changes
    if (product.isAvailable && activeConfig.notifyOnPriceChange) {
      const previousPrice = previousState.price;
      const currentPrice = product.price;

      if (currentPrice > 0 && previousPrice > 0) {
        const percentChange = Math.abs((currentPrice - previousPrice) / previousPrice * 100);

        if (percentChange >= activeConfig.priceChangeThreshold) {
          previousState.price = currentPrice;
          previousState.priceHistory.push({ date: now, price: currentPrice });

          const priceDirection = currentPrice > previousPrice ? '📈 aumentou' : '📉 diminuiu';
          const message = `💰 O preço de **${product.productName}** ${priceDirection}!\nAntigo: R$ ${previousPrice.toFixed(2)}\nNovo: R$ ${currentPrice.toFixed(2)}\nVariação: ${percentChange.toFixed(1)}%\nLink: https://www.b2b.copagloja.com.br${product.link}`;
          changes.push(message);
        }
      }
    }

    // Update product history
    productsHistory.set(productId, previousState);
  }

  // Send notifications for changes
  if (changes.length > 0) {
    console.log(`Found ${changes.length} changes to notify`);
    
    // Send changes as separate messages to avoid hitting message length limits
    for (const message of changes) {
      await sendDiscordNotification(discordClient, message);
      
      // Add small delay between messages
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  } else {
    console.log('No changes detected');
  }
};

/**
 * Get monitoring statistics
 */
export const getMonitoringStats = (): {
  totalProducts: number;
  availableProducts: number;
  lastUpdate: Date | null;
} => {
  let lastUpdate: Date | null = null;
  let availableCount = 0;
  
  for (const history of productsHistory.values()) {
    if (!lastUpdate || history.lastChecked > lastUpdate) {
      lastUpdate = history.lastChecked;
    }
    
    if (history.isAvailable) {
      availableCount++;
    }
  }
  
  return {
    totalProducts: productsHistory.size,
    availableProducts: availableCount,
    lastUpdate
  };
};

/**
 * Get all product data for UI display
 */
export const getAllProducts = (): UIProduct[] => {
  // When in debug mode, return mock products directly
  if (process.env.DEBUG === 'true') {
    console.log('getAllProducts: Returning mock data (DEBUG=true)');
    return [
      {
        productId: '2296',
        productName: 'Blister Triplo Pokémon TCG Wooper',
        price: 23.60,
        isAvailable: true,
        link: '/triple-pack-pokemon-wooper-escarlate-e-violeta-8-fagulhas-impetuosas/p',
        imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165169/Pokemon-TCG-Scarlet---Violet--Surging-Sparks---Three-Booster-Blister---Wooper_PTBR.png?v=638636636658330000'
      },
      {
        productId: '2342',
        productName: 'Blister Triplo Pokémon Yanma',
        price: 23.60,
        isAvailable: false,
        link: '/blister-triplo-pokemon-estampa-2-escarlate-e-violeta-9-amigos-de-jornada/p',
        imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165531/Pokemon-TCG-Scarlet---Violet--Journey-Together---Three-Booster-Blister---alternativo-1.png.png?v=638779148428430000'
      },
      {
        productId: '2340',
        productName: 'Blister Unitário Pokémon EV9',
        price: 6.49,
        isAvailable: true,
        link: '/blister-unitario-pokemon-escarlate-e-violeta-9-amigos-de-jornada/p',
        imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165510/Pokemon-TCG-Scarlet---Violet.png.png?v=638768794287270000'
      },
      {
        productId: '2338',
        productName: 'Box Display Pokémon TCG Escarlate e Violeta 9',
        price: 233.49,
        isAvailable: true,
        link: '/box-display-pokemon-escarlate-e-violeta-9-amigos-de-jornada/p',
        imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165503/Pokemon-TCG-Scarlet---Violet--Journey-Together---Booster-Display_PTBR.png.png?v=638779149101570000'
      }
    ];
  }
  
  const products = [];
  
  for (const history of productsHistory.values()) {
    // Calculate price change data if there are at least 2 price points
    let lastPriceChange;
    let priceChangeDirection;
    
    if (history.priceHistory && history.priceHistory.length >= 2) {
      const lastTwo = history.priceHistory.slice(-2);
      const percentChange = ((lastTwo[1].price - lastTwo[0].price) / lastTwo[0].price) * 100;
      
      if (Math.abs(percentChange) >= 0.1) { // Only show changes >= 0.1%
        lastPriceChange = Math.abs(percentChange);
        priceChangeDirection = percentChange > 0 ? 'up' as const : 'down' as const;
      }
    }
    
    // Create product data with proper typing
    const productData: UIProduct = {
      productId: history.productId,
      productName: history.productName || history.productId, // Use name if available, otherwise ID
      price: history.price,
      isAvailable: history.isAvailable,
      link: history.link || `/p/${history.productId}`, // Use actual link if available
      lastPriceChange,
      priceChangeDirection,
      imageUrl: history.imageUrl // Use image URL from product history
    };
    
    products.push(productData);
  }
  
  return products;
};

/**
 * Send notification about product change
 */
export const sendProductNotification = async (
  client: Client | null,
  product: PokemonProduct,
  productHistory: ProductHistory,
  isAvailabilityChange: boolean,
  isPriceChange: boolean,
  oldPrice?: number
): Promise<void> => {
  const productLink = `https://www.b2b.copagloja.com.br${product.link}`;
  const productWithImage: UIProduct = {
    productId: product.productId,
    productName: product.productName,
    price: product.price,
    isAvailable: product.isAvailable,
    link: productLink,
    imageUrl: product.imageUrl,
    lastPriceChange: oldPrice ? Math.abs(product.price - oldPrice) / oldPrice * 100 : undefined,
    priceChangeDirection: oldPrice && product.price > oldPrice ? 'up' : 'down'
  };

  if (isAvailabilityChange) {
    const message = product.isAvailable
      ? `🟢 Produto disponível: ${product.productName}`
      : `🔴 Produto indisponível: ${product.productName}`;
    
    await sendDiscordNotification(client, message, productWithImage);
  }

  if (isPriceChange && oldPrice) {
    const priceDiff = product.price - oldPrice;
    const emoji = priceDiff > 0 ? '📈' : '📉';
    
    const message = `${emoji} Alteração de preço: ${product.productName}
Anterior: R$ ${oldPrice.toFixed(2)}
Atual: R$ ${product.price.toFixed(2)}
Diferença: ${priceDiff > 0 ? '+' : ''}R$ ${priceDiff.toFixed(2)} (${((priceDiff / oldPrice) * 100).toFixed(2)}%)`;
    
    await sendDiscordNotification(client, message, productWithImage);
  }
}; 