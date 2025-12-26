import * as puppeteer from 'puppeteer-core';
import { Client, GatewayIntentBits, TextChannel } from 'discord.js';
import { load } from 'cheerio';
import { runDuringBusinessHours } from './utils';
import { monitorPokemonProducts, getMonitoringStats, setMonitorConfig, getAllProducts } from './monitor';

// Check if we're in a Node.js environment
const isNodeEnvironment = typeof process !== 'undefined' && 
  process.versions != null && 
  process.versions.node != null;

// Environment variables
const EMAIL = process.env.COPAG_EMAIL || 'contato@lojapokemonsuper.com';
const PASSWORD = process.env.COPAG_PASSWORD || 'Pokemon8574@#';
const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const DISCORD_CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;
const BASE_URL = 'https://www.b2b.copagloja.com.br';
const LOGIN_URL = `${BASE_URL}/login`;

// Products to monitor - can be expanded
const PRODUCTS_TO_MONITOR = [
  { id: '139-special-edition', name: '139 Special Edition' },
  { id: 'baralho-estojo-duplo-1001', name: 'Baralho Estojo Duplo 1001' },
  // Add more products as needed
];

// Keep track of product availability to avoid duplicate notifications
const productAvailability: Record<string, boolean> = {};

// Initialize Discord client
const initDiscordClient = async (): Promise<Client | null> => {
  if (!DISCORD_TOKEN) {
    console.log('Discord token not provided. Skipping Discord integration.');
    return null;
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages]
  });

  try {
    await client.login(DISCORD_TOKEN);
    console.log('Discord bot logged in successfully');
    return client;
  } catch (error) {
    console.error('Failed to connect to Discord:', error);
    return null;
  }
};

// Send notification to Discord
const sendDiscordNotification = async (
  client: Client | null,
  message: string
): Promise<void> => {
  if (!client || !DISCORD_CHANNEL_ID) {
    console.log('Discord notification skipped:', message);
    return;
  }

  try {
    const channel = await client.channels.fetch(DISCORD_CHANNEL_ID);
    if (channel && channel instanceof TextChannel) {
      await channel.send(message);
      console.log('Discord notification sent successfully');
    } else {
      console.error('Discord channel not found or not a text channel');
    }
  } catch (error) {
    console.error('Failed to send Discord notification:', error);
  }
};

// Login to Copag B2B store
const loginToCopag = async (browser: puppeteer.Browser): Promise<puppeteer.Page> => {
  const page = await browser.newPage();
  
  // Set user agent to avoid detection
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36');
  
  console.log('Navigating to login page...');
  await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });
  
  // Wait for the email input field to appear
  await page.waitForSelector('input[type="text"]');
  
  // Fill in the login form
  console.log('Filling login form...');
  await page.type('input[type="text"]', EMAIL);
  await page.type('input[type="password"]', PASSWORD);
  
  // Click the login button
  const loginButton = await page.$('button[type="submit"]');
  if (loginButton) {
    await loginButton.click();
    await page.waitForNavigation({ waitUntil: 'networkidle2' });
    console.log('Logged in successfully');
  } else {
    console.error('Login button not found');
  }
  
  return page;
};

// Check product availability
const checkProductAvailability = async (
  page: puppeteer.Page, 
  productId: string, 
  productName: string
): Promise<boolean> => {
  const productUrl = `${BASE_URL}/produto/${productId}`;
  
  console.log(`Checking availability for ${productName}...`);
  await page.goto(productUrl, { waitUntil: 'networkidle2' });
  
  // Get the page content
  const content = await page.content();
  const $ = load(content);
  
  // Look for indicators of availability
  // This selector might need adjustment based on the actual website structure
  const isOutOfStock = $('span:contains("Indisponivel")').length > 0;
  
  return !isOutOfStock;
};

// Main monitoring function
export const monitorStock = async (): Promise<void> => {
  // Skip if not in Node.js environment
  if (!isNodeEnvironment) {
    console.log('Skipping stock monitoring in non-Node.js environment');
    return;
  }

  console.log('Starting stock monitoring...');
  
  // Initialize Discord client
  const discordClient = await initDiscordClient();
  
  try {
    // Launch browser
    const browser = await puppeteer.launch({
      headless: true,
      executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    // Login to Copag
    const page = await loginToCopag(browser);
    
    // Check each product
    for (const product of PRODUCTS_TO_MONITOR) {
      const isAvailable = await checkProductAvailability(page, product.id, product.name);
      
      // Get previous availability status or default to false
      const wasAvailable = productAvailability[product.id] || false;
      
      // Update current availability
      productAvailability[product.id] = isAvailable;
      
      // If product has become available, send notification
      if (isAvailable && !wasAvailable) {
        const message = `🎉 **${product.name}** está disponível para compra!\nAcesse: ${BASE_URL}/produto/${product.id}`;
        await sendDiscordNotification(discordClient, message);
      }
      
      // If product is no longer available, but was available before
      if (!isAvailable && wasAvailable) {
        const message = `⚠️ **${product.name}** não está mais disponível.`;
        await sendDiscordNotification(discordClient, message);
      }
    }
    
    // Close browser
    await browser.close();
    
    console.log('Stock monitoring completed');
  } catch (error) {
    console.error('Error during stock monitoring:', error);
    await sendDiscordNotification(
      discordClient,
      '❌ Error during stock monitoring. Check the logs for details.'
    );
  }
  
  // Close Discord client if it exists
  if (discordClient) {
    discordClient.destroy();
  }
};

// Export functions for use in the application
export {
  monitorPokemonProducts,
  getMonitoringStats,
  setMonitorConfig,
  runDuringBusinessHours,
  getAllProducts
}; 