// Types for product data

export interface PokemonProduct {
  productId: string;
  productName: string;
  description: string;
  link: string;
  linkText: string;
  brand: string;
  categories: string[];
  items: any[];
  isAvailable: boolean;
  price: number;
  imageUrl?: string;
}

export interface ProductItem {
  itemId: string;
  ean: string;
  name: string;
  images: ProductImage[];
  sellers: ProductSeller[];
}

export interface ProductImage {
  imageUrl: string;
}

export interface ProductSeller {
  sellerId: string;
  commertialOffer: {
    Price: number;
    ListPrice: number;
    AvailableQuantity: number;
  };
}

export interface ProductHistory {
  productId: string;
  productName: string;
  lastChecked: Date;
  isAvailable: boolean;
  price: number;
  link: string;
  imageUrl?: string;
  priceHistory: { date: Date; price: number }[];
  availabilityHistory: { date: Date; available: boolean }[];
}

export interface ApiResponse {
  data: {
    productSearch: {
      products: any[];
      recordsFiltered: number;
    }
  }
}

export interface SearchResult {
  products: PokemonProduct[];
  totalProducts: number;
  currentPage: number;
  totalPages: number;
}

export interface MonitorConfig {
  checkIntervalMinutes: number;
  notifyOnPriceChange: boolean;
  notifyOnAvailabilityChange: boolean;
  priceChangeThreshold: number; // percentage
  filterByCollection?: string[];
  maxPriceFilter?: number;
}

export interface UIProduct {
  productId: string;
  productName: string;
  price: number;
  isAvailable: boolean;
  link: string;
  lastPriceChange?: number;
  priceChangeDirection?: 'up' | 'down';
  imageUrl?: string;
} 