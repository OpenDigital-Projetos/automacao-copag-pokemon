/// <reference lib="dom" />

// Check if we're in a Node.js environment
const isNodeEnvironment = typeof process !== 'undefined' && 
  process.versions != null && 
  process.versions.node != null;

// Import puppeteer only in Node.js environment
import * as puppeteer from 'puppeteer-core';
import { setAuthCookies } from './api';

// Constants
const BASE_URL = 'https://www.b2b.copagloja.com.br';
const LOGIN_URL = `${BASE_URL}/login`;

// Environment variables
const EMAIL = process.env.COPAG_EMAIL || 'contato@lojapokemonsuper.com';
const PASSWORD = process.env.COPAG_PASSWORD || 'Pokemon8574@#';

/**
 * Initialize browser and authenticate on the Copag B2B store
 * Returns the page and browser objects for further operations
 */
export const initBrowser = async (): Promise<{
  page: puppeteer.Page; 
  browser: puppeteer.Browser;
}> => {
  if (!isNodeEnvironment) {
    throw new Error('Puppeteer can only be used in a Node.js environment');
  }
  
  const chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome';
  console.log(`Launching browser with executable path: ${chromePath}`);
  
  // Check if running in WSL
  const isWSL = process.platform === 'linux' && chromePath.includes('/mnt/c/');
  
  // Launch browser with appropriate options for WSL
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chromePath,
    args: [
      '--no-sandbox', 
      '--disable-setuid-sandbox',
      ...(isWSL ? ['--disable-gpu', '--no-first-run', '--no-zygote'] : [])
    ],
    ...(isWSL ? { ignoreDefaultArgs: ['--disable-extensions'] } : {})
  });
  
  // Create a new page
  const page = await browser.newPage();
  
  // Set user agent to avoid detection
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36');
  
  try {
    // Login to the store
    await login(page);
    
    // Get cookies for API requests
    const cookies = await page.cookies();
    const cookieString = cookies.map(cookie => `${cookie.name}=${cookie.value}`).join('; ');
    
    // Set cookies for API module
    setAuthCookies(cookieString);
    
    return { page, browser };
  } catch (error) {
    await browser.close();
    throw error;
  }
};

/**
 * Login to the Copag B2B store
 */
export const login = async (page: puppeteer.Page): Promise<void> => {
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
    throw new Error('Login button not found');
  }
};

/**
 * Navigate to Pokemon category and extract all product URLs
 */
export const extractPokemonProductUrls = async (page: puppeteer.Page): Promise<string[]> => {
  const productUrls: string[] = [];
  let currentPage = 1;
  let hasNextPage = true;
  
  while (hasNextPage) {
    // Navigate to the Pokemon page with current pagination
    const url = `${BASE_URL}/pokemon?order=OrderByNameASC&page=${currentPage}`;
    console.log(`Navigating to ${url}`);
    
    await page.goto(url, { waitUntil: 'networkidle2' });
    
    // Extract all product links on the current page
    const links = await page.evaluate(() => {
      const productLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href*="/p"]'));
      return productLinks.map((link: HTMLAnchorElement) => link.href);
    });
    
    console.log(`Found ${links.length} products on page ${currentPage}`);
    productUrls.push(...links);
    
    // Check if there's a next page button
    const hasNext = await page.evaluate(() => {
      const nextButton = document.querySelector<HTMLButtonElement>('button[aria-label="Next"]');
      return nextButton !== null && !nextButton.disabled;
    });
    
    if (hasNext) {
      currentPage++;
    } else {
      hasNextPage = false;
    }
    
    // Add a small delay to avoid overloading the server
    if (hasNextPage) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  return productUrls;
};

/**
 * Check if a product is available
 */
export const checkProductAvailability = async (
  page: puppeteer.Page,
  productUrl: string
): Promise<{ available: boolean; price: number }> => {
  await page.goto(productUrl, { waitUntil: 'networkidle2' });
  
  // Extract availability and price information
  const result = await page.evaluate(() => {
    // Check for "Indisponivel" text or out of stock indicators
    const outOfStockElem = document.querySelector('.vtex-availability-notify-0-x-trigger');
    const isOutOfStock = Boolean(outOfStockElem);
    
    // Extract price if available
    let price = 0;
    const priceElem = document.querySelector('.vtex-store-components-3-x-sellingPrice .vtex-store-components-3-x-currencyContainer');
    if (priceElem) {
      const priceText = priceElem?.textContent || '';
      // Extract numeric value from price text (e.g., "R$ 123,45" -> 123.45)
      const matches = priceText.match(/\d+[,.]\d+/);
      if (matches && matches[0]) {
        price = parseFloat(matches[0].replace(',', '.'));
      }
    }
    
    return {
      available: !isOutOfStock,
      price
    };
  });
  
  return result;
}; 