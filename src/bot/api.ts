import { ApiResponse, PokemonProduct, SearchResult } from './types';

// Constants
const BASE_URL = 'https://www.b2b.copagloja.com.br';
const API_ENDPOINT = `${BASE_URL}/_v/private/graphql/v1?workspace=master&maxAge=short&appsEtag=remove&domain=store&locale=pt-BR`;

// Cookies and headers need to be set with authenticated values
let authCookies = '';

// Set auth cookies for API requests
export const setAuthCookies = (cookies: string): void => {
  authCookies = cookies;
};

/**
 * Fetch products from the API with pagination
 */
export const fetchPokemonProducts = async (page: number = 1): Promise<SearchResult> => {
  try {
    // Enable debugging
    const enableDebug = process.env.DEBUG === 'true' || true;
    
    // Construct the GraphQL request body
    const body = {
      operationName: "productSearchV3",
      variables: {},
      extensions: {
        persistedQuery: {
          version: 1,
          sha256Hash: "9177ba6f883473505dc99fcf2b679a6e270af6320a157f0798b92efeab98d5d3",
          sender: "vtex.store-resources@0.x",
          provider: "vtex.search-graphql@0.x"
        },
        variables: encodeVariables(page)
      }
    };

    // Build request headers with current cookies
    const headers = {
      'accept': '*/*',
      'accept-language': 'en-US,en;q=0.9,pt;q=0.8',
      'content-type': 'application/json',
      'cookie': authCookies,
      'origin': BASE_URL,
      'referer': `${BASE_URL}/pokemon?order=OrderByNameASC&page=${page}`,
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      'priority': 'u=1, i',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-origin',
      'x-kl-kis-ajax-request': 'Ajax_Request'
    };

    if (enableDebug) {
      console.log('=== DEBUG: API REQUEST ===');
      console.log('Endpoint:', API_ENDPOINT);
      console.log('Headers:', JSON.stringify(headers, null, 2));
      console.log('Body:', JSON.stringify(body, null, 2));
    }

    // Make the API request
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    if (enableDebug) {
      console.log('=== DEBUG: API RESPONSE ===');
      console.log('Status:', response.status);
      console.log('Status Text:', response.statusText);
      
      // Simple approach to convert Headers to object
      const headerObj: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headerObj[key] = value;
      });
      console.log('Headers:', JSON.stringify(headerObj, null, 2));
    }

    if (!response.ok) {
      const errorText = await response.text();
      if (enableDebug) {
        console.error('API Error Response:', errorText);
      }
      throw new Error(`API request failed with status ${response.status}: ${errorText.substring(0, 200)}`);
    }

    // Parse the response
    const result: ApiResponse = await response.json();
    
    if (enableDebug) {
      console.log('Response data sample:', JSON.stringify(result.data?.productSearch?.products?.slice(0, 1) || 'No products found', null, 2));
    }
    
    // Verify response structure
    if (!result.data || !result.data.productSearch || !Array.isArray(result.data.productSearch.products)) {
      console.error('Invalid API response format:', JSON.stringify(result, null, 2).substring(0, 500));
      throw new Error('Invalid API response format');
    }
    
    // Parse the results
    const products = mapApiResponseToProducts(result);
    const totalProducts = result.data.productSearch.recordsFiltered;
    const totalPages = Math.ceil(totalProducts / 12); // 12 products per page
    
    if (enableDebug) {
      console.log(`Found ${products.length} products on page ${page} of ${totalPages}`);
    }
    
    return {
      products,
      totalProducts,
      currentPage: page,
      totalPages
    };
  } catch (error) {
    console.error('Error fetching products:', error);
    // Return empty result instead of throwing to prevent app crashes
    return {
      products: [],
      totalProducts: 0,
      currentPage: page,
      totalPages: 0
    };
  }
};

/**
 * Fetch all Pokemon products using GraphQL API
 */
export const fetchAllPokemonProducts = async (): Promise<PokemonProduct[]> => {
  try {
    // Enable debugging
    const enableDebug = process.env.DEBUG === 'true' || true;
    
    // Construct the request body using the same structure as the curl command
    const body = {
      operationName: "productSearchV3",
      variables: {},
      extensions: {
        persistedQuery: {
          version: 1,
          sha256Hash: "9177ba6f883473505dc99fcf2b679a6e270af6320a157f0798b92efeab98d5d3",
          sender: "vtex.store-resources@0.x",
          provider: "vtex.search-graphql@0.x"
        },
        variables: encodeVariables(1, 100) // Fetch first 100 products
      }
    };

    // Build request headers with current cookies
    const headers = {
      'accept': '*/*',
      'accept-language': 'en-US,en;q=0.9,pt;q=0.8',
      'content-type': 'application/json',
      'cookie': authCookies,
      'origin': BASE_URL,
      'priority': 'u=1, i',
      'referer': `${BASE_URL}/pokemon?order=OrderByNameASC`,
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-origin',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      'x-kl-kis-ajax-request': 'Ajax_Request'
    };

    if (enableDebug) {
      console.log('=== DEBUG: ALL PRODUCTS API REQUEST ===');
      console.log('Endpoint:', API_ENDPOINT);
      console.log('Headers:', JSON.stringify(headers, null, 2));
      console.log('Body:', JSON.stringify(body, null, 2));
    }

    // Make the API request
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });

    if (enableDebug) {
      console.log('=== DEBUG: ALL PRODUCTS API RESPONSE ===');
      console.log('Status:', response.status);
      console.log('Status Text:', response.statusText);
      
      // Simple approach to convert Headers to object
      const headerObj: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headerObj[key] = value;
      });
      console.log('Headers:', JSON.stringify(headerObj, null, 2));
    }

    if (!response.ok) {
      const errorText = await response.text();
      if (enableDebug) {
        console.error('API Error Response:', errorText);
      }
      throw new Error(`API request failed with status ${response.status}: ${errorText.substring(0, 200)}`);
    }

    const data = await response.json();
    
    if (enableDebug) {
      // Type assertion for data to avoid TypeScript errors
      const dataObj = data as Record<string, any>;
      console.log('Response structure:', Object.keys(dataObj));
      console.log('Response data sample:', JSON.stringify(
        dataObj.data?.productSearch?.products?.slice(0, 1) || 'No products found', 
        null, 
        2
      ));
    }

    // Type assertion for data
    const dataObj = data as Record<string, any>;
    if (!dataObj.data || !dataObj.data.productSearch || !Array.isArray(dataObj.data.productSearch.products)) {
      console.error('Invalid API response format:', JSON.stringify(dataObj, null, 2).substring(0, 500));
      return [];
    }
    
    const products = dataObj.data.productSearch.products;
    if (enableDebug) {
      console.log(`Found ${products.length} total products`);
    }

    return products.map((product: any): PokemonProduct => {
      const price = product.items[0]?.sellers[0]?.commertialOffer?.Price || 0;
      const availability = product.items[0]?.sellers[0]?.commertialOffer?.AvailableQuantity > 0;
      const imageUrl = product.images[0]?.imageUrl || undefined;

      return {
        productId: product.productId,
        productName: product.productName,
        description: product.description || product.descriptionText || '',
        price: price,
        isAvailable: availability,
        link: product.link,
        linkText: product.linkText || product.productId || '',
        brand: product.brand || 'Copag',
        categories: product.categories || ['Pokémon'],
        items: product.items || [],
        imageUrl: imageUrl
      };
    });
  } catch (error) {
    console.error('Error fetching Pokémon products:', error);
    return [];
  }
};

/**
 * Generate mock product data for development/testing
 */
const generateMockProducts = (): any[] => {
  return [
    {
      productId: '2296',
      productName: 'Blister Triplo Pokémon TCG Wooper Escarlate E Violeta 8 Fagulhas Impetuosas',
      description: 'Atenção: Este produto faz parte de uma PRÉ-VENDA! Os pedidos serão faturados e enviados a partir do dia 8 de novembro. Garanta já o seu e seja um dos primeiros a receber!',
      link: '/triple-pack-pokemon-wooper-escarlate-e-violeta-8-fagulhas-impetuosas/p',
      linkText: 'triple-pack-pokemon-wooper-escarlate-e-violeta-8-fagulhas-impetuosas',
      brand: 'Copag',
      categories: ['/Pokémon/Escarlate e Violeta 8/', '/Pokémon/'],
      imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165169/Pokemon-TCG-Scarlet---Violet--Surging-Sparks---Three-Booster-Blister---Wooper_PTBR.png?v=638636636658330000',
      isAvailable: true,
      price: 23.60
    },
    {
      productId: '2342',
      productName: 'Blister Triplo Pokémon Yanma Escarlate E Violeta 9 Amigos de Jornada',
      description: 'Na expansão Pokémon Escarlate e Violeta – Amigos de Jornada, Treinadores e Pokémon trabalham juntos para alcançar seu verdadeiro potencial.',
      link: '/blister-triplo-pokemon-estampa-2-escarlate-e-violeta-9-amigos-de-jornada/p',
      linkText: 'blister-triplo-pokemon-estampa-2-escarlate-e-violeta-9-amigos-de-jornada',
      brand: 'Copag',
      categories: ['/Pokémon/Escarlate e Violeta 9/', '/Pokémon/'],
      imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165531/Pokemon-TCG-Scarlet---Violet--Journey-Together---Three-Booster-Blister---alternativo-1.png.png?v=638779148428430000',
      isAvailable: false,
      price: 23.60
    },
    {
      productId: '2340',
      productName: 'Blister Unitário Pokémon Escarlate e Violeta 9 Amigos de Jornada',
      description: 'Na expansão Pokémon Escarlate e Violeta – Amigos de Jornada, Treinadores e Pokémon unem forças para alcançar seu verdadeiro potencial.',
      link: '/blister-unitario-pokemon-escarlate-e-violeta-9-amigos-de-jornada/p',
      linkText: 'blister-unitario-pokemon-escarlate-e-violeta-9-amigos-de-jornada',
      brand: 'Copag',
      categories: ['/Pokémon/Escarlate e Violeta 9/', '/Pokémon/'],
      imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165510/Pokemon-TCG-Scarlet---Violet.png.png?v=638768794287270000',
      isAvailable: true,
      price: 6.49
    },
    {
      productId: '2292',
      productName: 'Box Display Pokémon TCG Escarlate E Violeta 8 Fagulhas Impetuosas',
      description: 'Atenção: Este produto faz parte de uma PRÉ-VENDA! Os pedidos serão faturados e enviados a partir do dia 8 de novembro.',
      link: '/box-display-pokemon-escarlate-e-violeta-8-fagulhas-impetuosas/p',
      linkText: 'box-display-pokemon-escarlate-e-violeta-8-fagulhas-impetuosas',
      brand: 'Copag',
      categories: ['/Pokémon/Escarlate e Violeta 8/', '/Pokémon/'],
      imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165158/Pokemon-TCG-Scarlet---Violet--Surging-Sparks---Booster-Display_PTBR.png?v=638636568867530000',
      isAvailable: false,
      price: 233.48
    },
    {
      productId: '2338',
      productName: 'Box Display Pokémon TCG Escarlate e Violeta 9 Amigos de Jornada',
      description: 'Na expansão Pokémon Escarlate e Violeta – Amigos de Jornada, o poder da amizade transforma batalhas!',
      link: '/box-display-pokemon-escarlate-e-violeta-9-amigos-de-jornada/p',
      linkText: 'box-display-pokemon-escarlate-e-violeta-9-amigos-de-jornada',
      brand: 'Copag',
      categories: ['/Pokémon/Escarlate e Violeta 9/', '/Pokémon/'],
      imageUrl: 'https://b2bcopagloja.vtexassets.com/arquivos/ids/165503/Pokemon-TCG-Scarlet---Violet--Journey-Together---Booster-Display_PTBR.png.png?v=638779149101570000',
      isAvailable: true,
      price: 233.49
    }
  ];
};

/**
 * Map API response to our product model
 */
const mapApiResponseToProducts = (response: ApiResponse): PokemonProduct[] => {
  return response.data.productSearch.products.map(product => {
    // Check if item is available (has quantity > 0)
    const firstItem = product.items && product.items[0];
    const firstSeller = firstItem?.sellers && firstItem.sellers[0];
    
    const isAvailable = firstSeller?.commertialOffer?.AvailableQuantity > 0;
    const price = firstSeller?.commertialOffer?.Price || 0;
    const imageUrl = firstItem?.images && firstItem.images[0] ? firstItem.images[0].imageUrl : '';
    
    return {
      productId: product.productId,
      productName: product.productName,
      description: product.description,
      link: product.link,
      linkText: product.linkText,
      brand: product.brand,
      categories: product.categories,
      items: product.items,
      isAvailable,
      price,
      imageUrl
    };
  });
};

/**
 * Create the encoded variables for the GraphQL query
 * This is specific to the Copag store API
 */
const encodeVariables = (page: number, count: number = 12): string => {
  // Calculate from/to values for pagination
  const from = (page - 1) * count;
  const to = from + (count - 1);
  
  const variables = {
    hideUnavailableItems: false,
    skusFilter: "ALL",
    simulationBehavior: "default",
    installmentCriteria: "MAX_WITHOUT_INTEREST",
    productOriginVtex: false,
    map: "c",
    query: "pokemon",
    orderBy: "OrderByNameASC",
    from,
    to,
    selectedFacets: [{key: "c", value: "pokemon"}],
    facetsBehavior: "Static",
    categoryTreeBehavior: "default",
    withFacets: false,
    advertisementOptions: {
      showSponsored: true,
      sponsoredCount: 3,
      advertisementPlacement: "top_search",
      repeatSponsoredProducts: true
    }
  };
  
  return Buffer.from(JSON.stringify(variables)).toString('base64');
};

/**
 * Authenticate with the Copag B2B store directly using API
 * This is an alternative to browser-based authentication
 */
export const authenticateWithApi = async (): Promise<boolean> => {
  const email = process.env.COPAG_EMAIL || 'contato@lojapokemonsuper.com';
  const password = process.env.COPAG_PASSWORD || 'Pokemon8574@#';
  
  try {
    console.log('Attempting direct API authentication...');
    
    // First, get the CSRF token from the login page
    const loginPageResponse = await fetch(`${BASE_URL}/login`, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36'
      }
    });
    
    // Get cookies from the response
    const cookies = loginPageResponse.headers.get('set-cookie');
    if (!cookies) {
      throw new Error('No cookies received from login page');
    }
    
    // Attempt to login
    const loginResponse = await fetch(`${BASE_URL}/api/vtexid/pub/authentication/classic/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
        'Cookie': cookies
      },
      body: JSON.stringify({
        login: email,
        password: password
      })
    });
    
    const loginData = await loginResponse.json();
    
    // Save the authentication cookies
    const authCookies = loginResponse.headers.get('set-cookie');
    if (authCookies) {
      setAuthCookies(authCookies);
      console.log('Successfully authenticated via API');
      return true;
    } else {
      console.error('Authentication failed: No auth cookies received');
      return false;
    }
  } catch (error) {
    console.error('Error during API authentication:', error);
    return false;
  }
};

/**
 * Fetch a single product details by ID
 */
export const fetchProductById = async (productId: string): Promise<PokemonProduct | null> => {
  try {
    // Check if we're in debug mode
    const isDebugMode = process.env.DEBUG === 'true';
    
    if (isDebugMode) {
      // Return mock data for testing
      const mockProducts = generateMockProducts();
      const product = mockProducts.find(p => p.productId === productId);
      return product || null;
    }
    
    // Fetch all products and find the one with matching ID
    // This is a temporary solution until a direct API endpoint is available
    const allProducts = await fetchAllPokemonProducts();
    const product = allProducts.find(p => p.productId === productId);
    
    if (!product) {
      return null;
    }
    
    return product as PokemonProduct;
  } catch (error) {
    console.error(`Error fetching product ${productId}:`, error);
    throw error;
  }
};

/**
 * Fetch a specific product by ID using the direct Product query operation
 */
export const fetchProductDetails = async (productId: string): Promise<any> => {
  try {
    // Enable debugging
    const enableDebug = process.env.DEBUG === 'true' || true;
    
    // Prepare variables for the query
    const variables = {
      skipCategoryTree: true,
      slug: `box-display-pokemon-escarlate-e-violeta-9-amigos-de-jornada`,
      identifier: {
        field: "id",
        value: productId
      }
    };
    
    // Encode variables to base64
    const encodedVariables = Buffer.from(JSON.stringify(variables)).toString('base64');
    
    // Construct request body exactly as in the curl command
    const body = {
      operationName: "Product",
      variables: {},
      extensions: {
        persistedQuery: {
          version: 1,
          sha256Hash: "927903ad39cdf2cd3ade6d175a9358fcf18381ab2fd0343ad89cf2e04d04c53e",
          sender: "vtex.store-resources@0.x",
          provider: "vtex.search-graphql@0.x"
        },
        variables: encodedVariables
      }
    };
    
    // Set up headers exactly as in the curl command
    const headers = {
      'accept': '*/*',
      'accept-language': 'en-US,en;q=0.9,pt;q=0.8',
      'content-type': 'application/json',
      'cookie': authCookies,
      'origin': 'https://www.b2b.copagloja.com.br',
      'priority': 'u=1, i',
      'referer': `https://www.b2b.copagloja.com.br/box-display-pokemon-escarlate-e-violeta-9-amigos-de-jornada/p`,
      'sec-ch-ua': '"Google Chrome";v="135", "Not-A.Brand";v="8", "Chromium";v="135"',
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
      'sec-fetch-dest': 'empty',
      'sec-fetch-mode': 'cors',
      'sec-fetch-site': 'same-origin',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
      'x-kl-kis-ajax-request': 'Ajax_Request'
    };
    
    // Log request details if debugging is enabled
    if (enableDebug) {
      console.log('=== DEBUG: PRODUCT DETAILS REQUEST ===');
      console.log('Product ID:', productId);
      console.log('API Endpoint:', API_ENDPOINT);
      console.log('Headers:', JSON.stringify(headers, null, 2));
      console.log('Request Body:', JSON.stringify(body, null, 2));
    }
    
    // Make the API request
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
    
    // Log response details if debugging is enabled
    if (enableDebug) {
      console.log('=== DEBUG: PRODUCT DETAILS RESPONSE ===');
      console.log('Status:', response.status);
      console.log('Status Text:', response.statusText);
      
      // Convert headers to object for logging
      const headerObj: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headerObj[key] = value;
      });
      console.log('Headers:', JSON.stringify(headerObj, null, 2));
    }
    
    // Check for errors
    if (!response.ok) {
      const errorText = await response.text();
      if (enableDebug) {
        console.error('API Error Response:', errorText);
      }
      throw new Error(`API request failed with status ${response.status}: ${errorText.substring(0, 200)}`);
    }
    
    // Parse the response
    const data = await response.json();
    
    if (enableDebug) {
      console.log('Product data:', JSON.stringify(data, null, 2).substring(0, 500) + '...');
    }
    
    // Return the full product data
    return data;
  } catch (error) {
    console.error('Error fetching product details:', error);
    return null;
  }
};

/**
 * Fetch products from multiple pages (1-4) and combine them
 */
export const fetchAllPokemonPages = async (): Promise<PokemonProduct[]> => {
  try {
    const enableDebug = process.env.DEBUG === 'true' || true;
    
    // Fetch products from pages 1-4
    const pages = [1, 2, 3, 4];
    if (enableDebug) {
      console.log(`Fetching products from ${pages.length} pages...`);
    }
    
    // Fetch all pages in parallel
    const pageResults = await Promise.all(
      pages.map(page => fetchPokemonProducts(page))
    );
    
    // Combine all products
    const allProducts: PokemonProduct[] = [];
    pageResults.forEach((result, index) => {
      if (enableDebug) {
        console.log(`Page ${pages[index]}: Found ${result.products.length} products`);
      }
      allProducts.push(...result.products);
    });
    
    if (enableDebug) {
      console.log(`Total unique products found: ${allProducts.length}`);
    }
    
    // Remove duplicates (based on productId)
    const uniqueProducts = allProducts.filter((product, index, self) => 
      index === self.findIndex(p => p.productId === product.productId)
    );
    
    return uniqueProducts;
  } catch (error) {
    console.error('Error fetching all Pokémon pages:', error);
    return [];
  }
}; 