// Test script to run the bot locally
import dotenv from 'dotenv';
import { monitorPokemonProducts } from './bot';

// Load environment variables from .env file
dotenv.config();

console.log('Starting Pokemon product monitor test run...');

// Run the stock monitoring function
monitorPokemonProducts()
  .then(() => {
    console.log('Bot test run completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Bot test run failed:', error);
    process.exit(1);
  }); 