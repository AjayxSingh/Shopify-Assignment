import dotenv from 'dotenv';

dotenv.config();

export const config = {
  SHOPIFY_STORE_URL: process.env.SHOPIFY_STORE_URL,
  SHOPIFY_ACCESS_TOKEN: process.env.SHOPIFY_ACCESS_TOKEN,
  API_VERSION: '2024-01',
  RATE_LIMIT_DELAY: 500, // ms between requests
  CONCURRENT_REQUESTS: 2, // max concurrent API requests
  
  // Excel column mappings
  COLUMN_MAPPINGS: {
    handle: 'Handle',
    title: 'Title',
    description: 'Description',
    productType: 'Product Type',
    vendor: 'Vendor',
    tags: 'Tags',
    price: 'Price',
    compareAtPrice: 'Compare at Price',
    sku: 'SKU',
    barcode: 'Barcode',
    inventoryQuantity: 'Inventory Quantity',
    weight: 'Weight',
    weightUnit: 'Weight Unit',
    imageUrl: 'Image URL',
    metafieldNamespace: 'Metafield Namespace',
    metafieldKey: 'Metafield Key',
    metafieldValue: 'Metafield Value',
    metafieldType: 'Metafield Type'
  }
};

export function validateConfig() {
  const missing = [];
  
  if (!config.SHOPIFY_STORE_URL || config.SHOPIFY_STORE_URL.includes('your-store')) {
    missing.push('SHOPIFY_STORE_URL');
  }
  
  if (!config.SHOPIFY_ACCESS_TOKEN) {
    missing.push('SHOPIFY_ACCESS_TOKEN');
  }
  
  if (missing.length > 0) {
    throw new Error(`Missing required configuration: ${missing.join(', ')}`);
  }
}