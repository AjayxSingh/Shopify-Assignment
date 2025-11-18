#!/usr/bin/env node

import { readFileSync, existsSync } from 'fs';

// Manual .env file loader
function loadEnv() {
    if (existsSync('.env')) {
        const envContent = readFileSync('.env', 'utf8');
        const lines = envContent.split('\n').filter(line => line.trim() && !line.startsWith('#'));
        
        lines.forEach(line => {
            const [key, value] = line.split('=').map(part => part.trim());
            if (key && value) {
                process.env[key] = value;
            }
        });
        console.log('✅ Loaded .env file');
    } else {
        console.log('❌ No .env file found');
    }
}

// Load environment variables
loadEnv();

const config = {
  SHOPIFY_STORE_URL: process.env.SHOPIFY_STORE_URL,
  SHOPIFY_ACCESS_TOKEN: process.env.SHOPIFY_ACCESS_TOKEN,
  API_VERSION: '2024-01'
};

console.log('🔧 Configuration check:');
console.log('   Store URL:', config.SHOPIFY_STORE_URL || 'MISSING');
console.log('   Access Token:', config.SHOPIFY_ACCESS_TOKEN ? '***PRESENT***' : 'MISSING');

// Validate configuration
if (!config.SHOPIFY_STORE_URL || !config.SHOPIFY_ACCESS_TOKEN) {
    console.error('❌ Missing Shopify configuration. Please check your .env file');
    process.exit(1);
}

class ShopifyClient {
  constructor() {
    this.baseUrl = `https://${config.SHOPIFY_STORE_URL}/admin/api/${config.API_VERSION}/graphql.json`;
    this.headers = {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': config.SHOPIFY_ACCESS_TOKEN
    };
  }

  async executeQuery(query, variables = null) {
    const payload = { query };
    if (variables) payload.variables = variables;

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.errors) {
        throw new Error(`GraphQL errors: ${result.errors.map(e => e.message).join(', ')}`);
      }

      return result.data;
    } catch (error) {
      console.error('   API request failed:', error.message);
      throw error;
    }
  }

  async getProductByHandle(handle) {
    const query = `
      query getProductByHandle($handle: String!) {
        productByHandle(handle: $handle) {
          id
          title
          handle
        }
      }
    `;
    
    try {
      const result = await this.executeQuery(query, { handle });
      return result.productByHandle;
    } catch (error) {
      if (error.message.includes('Could not find')) {
        return null;
      }
      throw error;
    }
  }

  async createSimpleProduct(productData) {
    const mutation = `
      mutation productCreate($input: ProductInput!) {
        productCreate(input: $input) {
          product {
            id
            title
            handle
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    // SIMPLE product data - NO variants
    const shopifyProductData = {
      title: productData.title,
      handle: productData.handle,
      descriptionHtml: productData.descriptionHtml || '',
      productType: productData.productType || '',
      vendor: productData.vendor || '',
      tags: productData.tags || []
      // NO variants field - let Shopify create default variant
    };

    console.log('   🎯 Creating simple product (no variants):', productData.title);
    console.log('   📦 Product data:', JSON.stringify(shopifyProductData, null, 2));
    
    const result = await this.executeQuery(mutation, { input: shopifyProductData });
    
    if (result.productCreate.userErrors.length > 0) {
      throw new Error(`Creation errors: ${result.productCreate.userErrors.map(e => `${e.field}: ${e.message}`).join(', ')}`);
    }

    return result.productCreate.product;
  }

  async updateSimpleProduct(productId, productData) {
    const mutation = `
      mutation productUpdate($input: ProductInput!) {
        productUpdate(input: $input) {
          product {
            id
            title
            handle
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    // SIMPLE product update data - NO variants
    const shopifyProductData = {
      id: productId,
      title: productData.title,
      descriptionHtml: productData.descriptionHtml || '',
      productType: productData.productType || '',
      vendor: productData.vendor || '',
      tags: productData.tags || []
      // NO variants field - keeping existing variants
    };

    console.log('   🔄 Updating simple product:', productData.title);
    console.log('   📦 Update data:', JSON.stringify(shopifyProductData, null, 2));
    
    const result = await this.executeQuery(mutation, { input: shopifyProductData });
    
    if (result.productUpdate.userErrors.length > 0) {
      throw new Error(`Update errors: ${result.productUpdate.userErrors.map(e => `${e.field}: ${e.message}`).join(', ')}`);
    }

    return result.productUpdate.product;
  }
}

class CSVReader {
  readProducts(filePath) {
    if (!existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const fileContent = readFileSync(filePath, 'utf8');
    const lines = fileContent.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
      throw new Error('CSV file is empty');
    }

    // Show what columns we found
    const headers = lines[0].split(',').map(h => h.trim());
    console.log('📋 Found columns in CSV:', headers);
    
    // Check for required columns
    const requiredColumns = ['Handle', 'Title'];
    const missingColumns = requiredColumns.filter(col => !headers.includes(col));
    
    if (missingColumns.length > 0) {
      throw new Error(`Missing required columns: ${missingColumns.join(', ')}. Found: ${headers.join(', ')}`);
    }

    const products = [];
    for (let i = 1; i < lines.length; i++) {
      const values = this.parseCSVLine(lines[i]);
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      
      console.log(`\n📝 Row ${i}:`);
      console.log('   Handle:', row['Handle']);
      console.log('   Title:', row['Title']);
      console.log('   Description:', row['Description']?.substring(0, 50) + '...');
      
      const product = this.parseProductRow(row);
      if (product) {
        products.push(product);
        console.log('   ✅ Valid product data');
      } else {
        console.log(`   ❌ Skipping row ${i} - invalid data`);
      }
    }

    return products;
  }

  parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    result.push(current.trim());
    return result;
  }

  parseProductRow(row) {
    const handle = row['Handle'];
    const title = row['Title'];

    if (!handle || !title || handle.trim() === '' || title.trim() === '') {
      return null;
    }

    // SIMPLE product data - NO variants, NO price
    const product = {
      title: title.trim(),
      handle: handle.trim(),
      descriptionHtml: row['Description']?.trim() || '',
      productType: row['Product Type']?.trim() || '',
      vendor: row['Vendor']?.trim() || '',
      tags: row['Tags'] ? row['Tags'].split(',').map(tag => tag.trim()).filter(tag => tag) : []
      // NO variants field - NO price field
    };

    return product;
  }
}

async function main() {
  console.log('\n🛍️  Shopify Product Sync - SIMPLE VERSION (No Variants)');
  console.log('='.repeat(60));

  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: node main.js <products.csv>');
    console.error('Example: node main.js products.csv');
    process.exit(1);
  }

  try {
    // Read products from CSV
    console.log(`\n📁 Reading products from: ${filePath}`);
    const reader = new CSVReader();
    const products = reader.readProducts(filePath);
    
    console.log(`\n📊 Found ${products.length} valid products to process`);

    if (products.length === 0) {
      console.log('❌ No valid products found. Please check your CSV format.');
      console.log('   Required columns: Handle, Title');
      process.exit(1);
    }

    // Initialize Shopify client
    console.log('\n🔌 Connecting to Shopify...');
    const client = new ShopifyClient();
    
    let createdCount = 0;
    let updatedCount = 0;
    let errorCount = 0;

    // Process each product
    console.log('\n🚀 Starting product sync (simple products only)...');
    for (let i = 0; i < products.length; i++) {
      const product = products[i];
      
      try {
        console.log(`\n${i + 1}/${products.length}: "${product.title}"`);
        
        // Check if product exists
        const existingProduct = await client.getProductByHandle(product.handle);
        
        if (existingProduct) {
          console.log(`   🔄 Product exists, updating: ${product.title}`);
          const result = await client.updateSimpleProduct(existingProduct.id, product);
          updatedCount++;
          console.log(`   ✅ Updated successfully: ${result.title}`);
          console.log(`   🔗 Product ID: ${result.id}`);
        } else {
          console.log(`   ➕ Creating simple product...`);
          const result = await client.createSimpleProduct(product);
          createdCount++;
          console.log(`   ✅ Created successfully: ${result.title}`);
          console.log(`   🔗 Product ID: ${result.id}`);
        }
        
        // Rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
        
      } catch (error) {
        errorCount++;
        console.log(`   ❌ Error: ${error.message}`);
      }
    }

    // Print summary
    console.log('\n' + '='.repeat(50));
    console.log('📈 SYNC SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Created: ${createdCount}`);
    console.log(`🔄 Updated: ${updatedCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log('='.repeat(50));

    if (createdCount > 0 || updatedCount > 0) {
      console.log('\n🎉 Success! Products synced.');
      if (createdCount > 0) {
        console.log('   New products created without variants.');
        console.log('   Shopify will automatically create a default variant.');
      }
      if (updatedCount > 0) {
        console.log('   Existing products updated with new information.');
      }
    }

  } catch (error) {
    console.error('\n💥 Fatal error:', error.message);
    process.exit(1);
  }
}

// Run the script
main();