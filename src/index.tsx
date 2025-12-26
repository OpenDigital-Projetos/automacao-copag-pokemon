import { Hono } from 'hono'
import { renderer } from './renderer'
import { serveStatic } from 'hono/cloudflare-workers'

// Check if we're in a Node.js environment
const isNodeEnvironment = typeof process !== 'undefined' && 
  process.versions != null && 
  process.versions.node != null;

// Define product type
type Product = {
  productId: string;
  productName: string;
  price: number;
  isAvailable: boolean;
  link: string;
  lastPriceChange?: number;
  priceChangeDirection?: 'up' | 'down';
  imageUrl?: string;
};

// API response types
interface DebugResponse {
  env: Record<string, string>;
  browserStatus: string;
  requestStatus: string;
  lastError: string | null;
}

interface ProductsResponse {
  products: Product[];
  lastUpdate: string | null;
  totalProducts: number;
  availableProducts: number;
}

// Only import bot functionality in Node.js environment or provide dummy implementations
let monitorPokemonProducts = async () => { 
  try {
    // Import API directly
    const apiModule = await import('./bot/api');
    // Use the cookies from environment
    if (process.env.SAMPLE_COOKIES) {
      apiModule.setAuthCookies(process.env.SAMPLE_COOKIES);
    }
    // Fetch all products from multiple pages
    return await apiModule.fetchAllPokemonPages();
  } catch (error) {
    console.error('Error monitoring products:', error);
    return [];
  }
};

let getMonitoringStats = async () => {
  try {
    // Import API directly
    const apiModule = await import('./bot/api');
    // Use the cookies from environment
    if (process.env.SAMPLE_COOKIES) {
      apiModule.setAuthCookies(process.env.SAMPLE_COOKIES);
    }
    // Fetch all products from multiple pages
    const products = await apiModule.fetchAllPokemonPages();
    
    return {
      totalProducts: products.length,
      availableProducts: products.filter(p => p.isAvailable).length,
      lastUpdate: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error getting monitoring stats:', error);
    return { totalProducts: 0, availableProducts: 0, lastUpdate: null };
  }
};

let runDuringBusinessHours = () => {
  const now = new Date();
  const hours = now.getHours();
  const day = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  
  // Business hours: Monday-Friday, 9AM-5PM
  return day >= 1 && day <= 5 && hours >= 9 && hours < 17;
};

let getAllProducts = async (): Promise<Product[]> => {
  try {
    // Import API directly
    const apiModule = await import('./bot/api');
    // Use the cookies from environment
    if (process.env.SAMPLE_COOKIES) {
      apiModule.setAuthCookies(process.env.SAMPLE_COOKIES);
    }
    // Fetch all products from multiple pages
    return await apiModule.fetchAllPokemonPages();
  } catch (error) {
    console.error('Error getting all products:', error);
    return [];
  }
};

// Create mock products when not running in Node.js
const mockProducts: Product[] = [
  {
    productId: '2296',
    productName: 'Blister Triplo Pokémon TCG Wooper',
    price: 23.60,
    isAvailable: true,
    link: '/triple-pack-pokemon-wooper'
  },
  {
    productId: '2342',
    productName: 'Blister Triplo Pokémon Yanma',
    price: 23.60,
    isAvailable: false,
    link: '/blister-triplo-pokemon-estampa-2'
  },
  {
    productId: '2340',
    productName: 'Blister Unitário Pokémon EV9',
    price: 6.49,
    isAvailable: true,
    link: '/blister-unitario-pokemon'
  }
];

// Only import these in Node.js environment
if (isNodeEnvironment) {
  try {
    const botModule = require('./bot');
    monitorPokemonProducts = botModule.monitorPokemonProducts;
    getMonitoringStats = botModule.getMonitoringStats;
    runDuringBusinessHours = botModule.runDuringBusinessHours;
    getAllProducts = botModule.getAllProducts || (() => [] as Product[]);
    console.log('Successfully loaded bot module functions');
  } catch (error) {
    console.error('Error loading bot module:', error);
  }
}

// Environment variables are injected by Cloudflare Workers
// Store your environment variables in the Cloudflare dashboard or .env file
const app = new Hono()

// Add middleware for request logging
app.use('*', async (c, next) => {
  console.log(`[${new Date().toISOString()}] ${c.req.method} ${c.req.url}`);
  
  // Log headers if debug is enabled
  if (process.env.DEBUG === 'true') {
    const headers: Record<string, string> = {};
    Object.entries(c.req.raw.headers).forEach(([key, value]) => {
      headers[key] = value.toString();
    });
    console.log('Request headers:', JSON.stringify(headers, null, 2));
  }
  
  const start = Date.now();
  await next();
  const end = Date.now();
  console.log(`Response time: ${end - start}ms`);
});

// Serve static files
app.use('/static/*', serveStatic({ root: './', manifest: {} }))

// Add renderer middleware
app.use(renderer)

// Add a test endpoint for trying API requests directly
app.post('/api/test-b2b-api', async (c) => {
  try {
    const requestData = await c.req.json();
    
    // Default values
    const cookies = requestData.cookies || '';
    const page = requestData.page || 1;
    const operationType = requestData.operationType || 'search'; // 'search', 'product', or 'multi-page'
    const productId = requestData.productId || '2338';
    
    // Log the test attempt
    console.log('Testing B2B API with:', JSON.stringify({
      operation: operationType,
      page: operationType === 'search' ? page : undefined,
      productId: operationType === 'product' ? productId : undefined,
      multiPage: operationType === 'multi-page',
      cookiesLength: cookies.length
    }, null, 2));
    
    // Import the API module dynamically
    const apiModule = await import('./bot/api');
    
    // Set the cookies if provided
    if (cookies) {
      apiModule.setAuthCookies(cookies);
    }
    
    let result;
    
    // Choose which operation to perform
    if (operationType === 'product') {
      // Fetch specific product details
      result = await apiModule.fetchProductDetails(productId);
    } else if (operationType === 'multi-page') {
      // Fetch products from all pages (1-4)
      result = await apiModule.fetchAllPokemonPages();
    } else {
      // Fetch products with pagination (single page)
      result = await apiModule.fetchPokemonProducts(page);
    }
    
    return c.json({
      success: true,
      operationType,
      result,
      debug: {
        page: operationType === 'search' ? page : undefined,
        productId: operationType === 'product' ? productId : undefined,
        multiPage: operationType === 'multi-page',
        productCount: operationType === 'multi-page' || operationType === 'search' 
          ? (Array.isArray(result) ? result.length : result.products?.length || 0) 
          : undefined,
        cookiesProvided: cookies.length > 0,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error in test-b2b-api:', error);
    const err = error as Error;
    return c.json({
      success: false,
      error: err.message || 'Unknown error',
      stack: process.env.DEBUG === 'true' ? err.stack : undefined,
      timestamp: new Date().toISOString()
    }, 500);
  }
});

// API endpoints
app.get('/api/products', async (c) => {
  try {
    const products = await getAllProducts();
    const stats = await getMonitoringStats();
    
    return c.json({
      products,
      lastUpdate: stats.lastUpdate,
      totalProducts: products.length,
      availableProducts: products.filter(p => p.isAvailable).length
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    return c.json({
      products: [],
      lastUpdate: null,
      totalProducts: 0,
      availableProducts: 0,
      error: (error as Error).message
    }, 500);
  }
});

app.get('/api/debug', (c) => {
  // Get environment variables
  const envVars = {
    DEBUG: process.env.DEBUG || 'false',
    NODE_ENV: process.env.NODE_ENV || 'development',
    CHROME_PATH: process.env.CHROME_PATH || 'not set',
    DISCORD_TOKEN: process.env.DISCORD_TOKEN ? '(set)' : '(not set)',
    API_KEY: process.env.API_KEY ? '(set)' : '(not set)'
  };
  
  // Get browser status information
  const browserStatus = isNodeEnvironment 
    ? process.env.CHROME_PATH 
      ? 'Path configured: ' + process.env.CHROME_PATH
      : 'No Chrome path configured'
    : 'Browser not available (not in Node.js environment)';
  
  // Get API connectivity status
  const requestStatus = isNodeEnvironment
    ? process.env.DEBUG === 'true'
      ? 'Using mock data (DEBUG=true)'
      : 'Live data mode (requires authentication)'
    : 'API not available (not in Node.js environment)';
  
  return c.json({
    env: envVars,
    browserStatus,
    requestStatus,
    lastError: null
  });
});

// Home page route
app.get('/', async (c) => {
  try {
    // Get data for the page
    const products = await getAllProducts();
    const stats = await getMonitoringStats();
    const debug = process.env.DEBUG === 'true';
    
    // Display environment info for debugging
    const debugInfo = {
      envVars: {
        DEBUG: process.env.DEBUG || 'false',
        NODE_ENV: process.env.NODE_ENV || 'development',
        CHROME_PATH: process.env.CHROME_PATH || 'not set'
      },
      browserStatus: isNodeEnvironment 
        ? process.env.CHROME_PATH 
          ? 'Path configured: ' + process.env.CHROME_PATH
          : 'No Chrome path configured'
        : 'Browser not available (not in Node.js environment)',
      requestStatus: isNodeEnvironment
        ? process.env.DEBUG === 'true'
          ? 'Using debug mode (DEBUG=true)'
          : 'Live data mode (requires authentication)'
        : 'Direct API mode',
      pagination: 'Fetching products from pages 1-4',
      lastError: null
    };
    
    return c.render(
      <div className="container">
        <h1>Copag Pokémon Monitor</h1>
        <p>Bot de monitoramento de produtos Pokémon na loja B2B da Copag</p>
        
        {debug && (
          <div className="debug-info">
            <h3>Debug Info</h3>
            <pre>{JSON.stringify({
              productsLength: products.length,
              stats,
              nodeEnv: isNodeEnvironment,
              debug: debug,
              environment: debugInfo.envVars,
              browserStatus: debugInfo.browserStatus,
              requestStatus: debugInfo.requestStatus,
              pagination: debugInfo.pagination
            }, null, 2)}</pre>
          </div>
        )}
        
        <div className="status-summary">
          <p><strong>Total de produtos:</strong> {stats.totalProducts}</p>
          <p><strong>Produtos disponíveis:</strong> {stats.availableProducts}</p>
          <p><strong>Última atualização:</strong> {stats.lastUpdate ? new Date(stats.lastUpdate).toLocaleString('pt-BR') : 'Nenhuma'}</p>
        </div>
        
        <h2>Produtos Monitorados</h2>
        
        {products.length > 0 ? (
          <div className="product-grid">
            {products.map((product) => (
              <div className="product-card" key={product.productId}>
                <h3>{product.productName}</h3>
                <div className="product-status">
                  <span className={product.isAvailable ? "badge available" : "badge unavailable"}>
                    {product.isAvailable ? "Disponível" : "Indisponível"}
                  </span>
                </div>
                <p className="product-price">R$ {product.price ? product.price.toFixed(2) : "N/A"}</p>
                {product.lastPriceChange && (
                  <p className="price-change">
                    {product.priceChangeDirection === 'up' ? "↑" : "↓"} 
                    {product.lastPriceChange.toFixed(2)}%
                  </p>
                )}
                <a href={`https://www.b2b.copagloja.com.br${product.link}`} target="_blank" rel="noopener noreferrer" className="button">Ver na Loja</a>
              </div>
            ))}
          </div>
        ) : (
          <p>Nenhum produto monitorado no momento.</p>
        )}
        
        <div className="action-buttons">
          <a href="/status" className="button">Ver Status Detalhado</a>
          <a href="/trigger" className="button button-primary">Acionar Monitoramento</a>
          <a href="/debug" className="button">Debug API</a>
        </div>
      </div>
    );
  } catch (error) {
    console.error('Error rendering home page:', error);
    return c.render(
      <div className="container">
        <h1>Copag Pokémon Monitor</h1>
        <div className="error-message">
          <h2>Erro ao carregar produtos</h2>
          <p>{(error as Error).message}</p>
          <a href="/debug" className="button">Debug API</a>
        </div>
      </div>
    );
  }
});

// Status route
app.get('/status', async (c) => {
  try {
    const isWorkingHours = runDuringBusinessHours();
    const stats = await getMonitoringStats();
    
    return c.render(
      <div className="container">
        <h1>Status do Monitor</h1>
        <div className="status-card">
          <p><strong>Status:</strong> Ativo</p>
          <p><strong>Horário comercial:</strong> {isWorkingHours ? 'Sim' : 'Não'}</p>
          <p><strong>Última verificação:</strong> {stats.lastUpdate ? new Date(stats.lastUpdate).toLocaleString('pt-BR') : 'Nenhuma'}</p>
          <p><strong>Total de produtos monitorados:</strong> {stats.totalProducts}</p>
          <p><strong>Produtos disponíveis:</strong> {stats.availableProducts}</p>
          <p><strong>Paginação:</strong> Páginas 1-4 do catálogo</p>
          <p><strong>Intervalo de verificação:</strong> 30 minutos durante horário comercial</p>
        </div>
        <a href="/" className="button">Voltar para Home</a>
        <a href="/trigger" className="button button-primary">Acionar Manualmente</a>
        <a href="/debug" className="button">Debug API</a>
      </div>
    );
  } catch (error) {
    console.error('Error rendering status page:', error);
    return c.render(
      <div className="container">
        <h1>Status do Monitor</h1>
        <div className="error-message">
          <h2>Erro ao carregar status</h2>
          <p>{(error as Error).message}</p>
          <a href="/debug" className="button">Debug API</a>
          <a href="/" className="button">Voltar para Home</a>
        </div>
      </div>
    );
  }
});

// Manual trigger route (protected with a simple authentication)
app.post('/trigger', async (c) => {
  const { key } = await c.req.json();
  
  // Verify API key (should match the one in your environment variables)
  if (key !== process.env.API_KEY) {
    return c.json({ success: false, message: 'Unauthorized' }, 401);
  }
  
  // Trigger stock monitoring
  try {
    const products = await monitorPokemonProducts();
    return c.json({ 
      success: true, 
      message: 'Pokemon product monitoring triggered successfully',
      productCount: products.length,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return c.json({ success: false, message: 'Failed to trigger monitoring', error: String(error) }, 500);
  }
});

// Trigger page (with form)
app.get('/trigger', (c) => {
  return c.render(
    <div className="container">
      <h1>Acionar Monitoramento</h1>
      <form id="trigger-form" className="trigger-form">
        <div className="form-group">
          <label htmlFor="api-key">Chave API:</label>
          <input type="password" id="api-key" name="api-key" required />
        </div>
        <button type="submit" className="button button-primary">Iniciar Monitoramento</button>
      </form>
      <div id="result" className="result-message"></div>
      <a href="/status" className="button">Voltar para Status</a>
      
      <script dangerouslySetInnerHTML={{__html: `
        document.getElementById('trigger-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const apiKey = document.getElementById('api-key').value;
          const resultElement = document.getElementById('result');
          
          resultElement.textContent = 'Iniciando monitoramento...';
          resultElement.className = 'result-message info';
          
          try {
            const response = await fetch('/trigger', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ key: apiKey })
            });
            
            const data = await response.json();
            
            if (response.ok) {
              resultElement.textContent = 'Monitoramento iniciado com sucesso!';
              resultElement.className = 'result-message success';
            } else {
              resultElement.textContent = 'Erro: ' + data.message;
              resultElement.className = 'result-message error';
            }
          } catch (error) {
            resultElement.textContent = 'Erro ao conectar ao servidor';
            resultElement.className = 'result-message error';
          }
        });
      `}} />
    </div>
  )
});

// Create a debug page route
app.get('/debug', (c) => {
  // Get sample cookies from environment
  const sampleCookies = process.env.SAMPLE_COOKIES || '';
  
  return c.render(
    <div className="container">
      <h1>Pokémon API Debug</h1>
      
      <div className="debug-section">
        <h2>API Test</h2>
        <p>Use this form to test the connection to the B2B Copag API directly.</p>
        
        <div className="api-test-form">
          <div className="form-group">
            <label htmlFor="cookies">Auth Cookies:</label>
            <textarea 
              id="cookies" 
              name="cookies" 
              rows={5} 
              placeholder="Paste the authentication cookies here..."
              className="form-control"
              defaultValue={sampleCookies}
            ></textarea>
            <small>Copy from your browser's network tab or use the curl command.</small>
            <button id="load-sample" className="button button-small">Load Sample Cookies</button>
          </div>
          
          <div className="form-group">
            <label>Operation Type:</label>
            <div className="radio-group">
              <label>
                <input type="radio" name="operation-type" value="search" checked /> 
                Search Products
              </label>
              <label>
                <input type="radio" name="operation-type" value="product" /> 
                Get Product Details
              </label>
              <label>
                <input type="radio" name="operation-type" value="multi-page" /> 
                Get All Pages (1-4)
              </label>
            </div>
          </div>
          
          <div className="form-group search-option">
            <label htmlFor="page">Page Number:</label>
            <input 
              type="number" 
              id="page" 
              name="page" 
              min="1" 
              defaultValue="1" 
              className="form-control"
            />
          </div>
          
          <div className="form-group product-option" style={{display: 'none'}}>
            <label htmlFor="product-id">Product ID:</label>
            <input 
              type="text" 
              id="product-id" 
              name="product-id" 
              defaultValue="2338" 
              className="form-control"
            />
            <small>Example: 2338 for "Box Display Pokémon TCG Escarlate e Violeta 9 Amigos de Jornada"</small>
          </div>
          
          <button id="test-api" className="button button-primary">Test API Connection</button>
        </div>
        
        <div className="result-container">
          <h3>API Response:</h3>
          <pre id="api-result">Results will appear here...</pre>
        </div>
      </div>
      
      <div className="debug-section">
        <h2>Environment Info</h2>
        <pre>{JSON.stringify({
          nodeEnv: process.env.NODE_ENV || 'development',
          debug: process.env.DEBUG === 'true',
          useMockData: process.env.USE_MOCK_DATA === 'true',
          isNodeEnvironment,
          apiEndpoint: 'https://www.b2b.copagloja.com.br/_v/private/graphql/v1',
          pagination: 'Support for pages 1-4',
          hasSampleCookies: sampleCookies.length > 0
        }, null, 2)}</pre>
      </div>
      
      <script dangerouslySetInnerHTML={{__html: `
        // Sample cookies are embedded in the page during server-side rendering
        const sampleCookies = ${JSON.stringify(sampleCookies)};
        
        // Load sample cookies button
        document.getElementById('load-sample').addEventListener('click', function(e) {
          e.preventDefault();
          document.getElementById('cookies').value = sampleCookies;
        });
        
        // Toggle between operation types
        const radioButtons = document.querySelectorAll('input[name="operation-type"]');
        radioButtons.forEach(radio => {
          radio.addEventListener('change', function() {
            const searchOption = document.querySelector('.search-option');
            const productOption = document.querySelector('.product-option');
            
            if (this.value === 'search') {
              searchOption.style.display = 'block';
              productOption.style.display = 'none';
            } else if (this.value === 'product') {
              searchOption.style.display = 'none';
              productOption.style.display = 'block';
            } else if (this.value === 'multi-page') {
              searchOption.style.display = 'none';
              productOption.style.display = 'none';
            }
          });
        });
        
        // Test API button
        document.getElementById('test-api').addEventListener('click', async function() {
          const cookies = document.getElementById('cookies').value;
          const operationType = document.querySelector('input[name="operation-type"]:checked').value;
          const page = parseInt(document.getElementById('page').value) || 1;
          const productId = document.getElementById('product-id').value;
          const resultEl = document.getElementById('api-result');
          
          resultEl.textContent = 'Loading...';
          
          try {
            const response = await fetch('/api/test-b2b-api', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                cookies,
                operationType,
                page,
                productId
              })
            });
            
            const data = await response.json();
            resultEl.textContent = JSON.stringify(data, null, 2);
          } catch (error) {
            resultEl.textContent = 'Error: ' + error.message;
          }
        });
      `}} />
      
      <a href="/" className="button">Back to Home</a>
    </div>
  );
});

// Cloudflare Workers scheduled event handler (run every 30 minutes)
export default {
  fetch: app.fetch,
  
  // This runs on a cron schedule (https://crontab.guru/)
  // "*/30 9-17 * * 1-5" = Every 30 minutes, 9 AM-5 PM, Monday-Friday
  scheduled: async (event: any, env: any, ctx: any) => {
    // Only run during business hours
    if (runDuringBusinessHours()) {
      ctx.waitUntil(monitorPokemonProducts());
    }
  }
}
