/**
 * Check if the current time is during business hours
 * Business hours are defined as 9 AM to 6 PM on weekdays (Monday to Friday)
 */
export const runDuringBusinessHours = (): boolean => {
  const now = new Date();
  const hours = now.getHours();
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  
  // Run during business hours (9 AM to 6 PM) on weekdays (Monday to Friday)
  return day >= 1 && day <= 5 && hours >= 9 && hours < 18;
};

/**
 * Format a price in Brazilian Reais
 */
export const formatCurrency = (price: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(price);
};

/**
 * Safely parse HTML content to extract text
 */
export const extractTextFromHtml = (html: string): string => {
  return html
    .replace(/<[^>]*>/g, ' ') // Remove HTML tags
    .replace(/\s+/g, ' ')     // Remove extra whitespace
    .trim();
};

/**
 * Truncate text to a maximum length
 */
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

/**
 * Compare two objects for equality
 */
export const objectsEqual = (obj1: any, obj2: any): boolean => {
  return JSON.stringify(obj1) === JSON.stringify(obj2);
};

/**
 * Delay execution for a specified number of milliseconds
 */
export const delay = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
}; 