import pLimit from 'p-limit';
import { config } from './config.js';
import { ShopifyClient } from './shopify-client.js';

export class ProductSync {
  constructor() {
    this.shopifyClient = new ShopifyClient();
    this.limit = pLimit(config.CONCURRENT_REQUESTS);
    this.processedCount = 0;
    this.errorCount = 0;
    this.results = [];
  }

  async syncProducts(products) {
    console.log(`Starting product sync for ${products.length} products`);
    console.log(`Target store: ${config.SHOPIFY_STORE_URL}`);

    const promises = products.map((productData, index) => 
      this.limit(() => this.processProduct(productData, index + 1))
    );

    await Promise.all(promises);
    this.printSummary();
    
    return {
      processed: this.processedCount,
      errors: this.errorCount,
      results: this.results
    };
  }

  async processProduct(productData, index) {
    try {
      console.log(`\nProcessing product ${index}: ${productData.title}`);
      
      const handle = productData.handle;
      const existingProduct = await this.shopifyClient.getProductByHandle(handle);

      let result;
      if (existingProduct) {
        console.log(`Updating existing product: ${productData.title}`);
        result = await this.shopifyClient.updateProduct(existingProduct.id, productData);
        console.log(`✅ Updated product: ${result.title}`);
      } else {
        console.log(`Creating new product: ${productData.title}`);
        result = await this.shopifyClient.createProduct(productData);
        console.log(`✅ Created product: ${result.title}`);
      }

      this.processedCount++;
      this.results.push({
        product: productData.title,
        status: 'success',
        action: existingProduct ? 'updated' : 'created',
        id: result.id
      });

      // Rate limiting between products
      await this.delay(config.RATE_LIMIT_DELAY);

    } catch (error) {
      this.errorCount++;
      console.log(`❌ Error processing product ${productData.title}: ${error.message}`);
      
      this.results.push({
        product: productData.title,
        status: 'error',
        error: error.message
      });
    }
  }

  printSummary() {
    console.log('\n' + '='.repeat(50));
    console.log('SYNC SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Successfully processed: ${this.processedCount}`);
    console.log(`❌ Errors: ${this.errorCount}`);
    console.log('='.repeat(50));
    
    // Print detailed results
    if (this.results.some(result => result.status === 'error')) {
      console.log('\nDetailed Results:');
      this.results.forEach(result => {
        if (result.status === 'error') {
          console.log(`❌ ${result.product}: ${result.error}`);
        }
      });
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}