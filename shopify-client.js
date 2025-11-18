import fetch from 'node-fetch';
import { config } from './config.js';

export class ShopifyClient {
  constructor() {
    this.baseUrl = `https://${config.SHOPIFY_STORE_URL}/admin/api/${config.API_VERSION}/graphql.json`;
    this.headers = {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': config.SHOPIFY_ACCESS_TOKEN
    };
  }

  async executeQuery(query, variables = null) {
    const payload = { query };
    if (variables) {
      payload.variables = variables;
    }

    let retries = 3;
    
    while (retries > 0) {
      try {
        const response = await fetch(this.baseUrl, {
          method: 'POST',
          headers: this.headers,
          body: JSON.stringify(payload),
          timeout: 30000
        });

        // Handle rate limiting
        if (response.status === 429) {
          const retryAfter = parseInt(response.headers.get('Retry-After') || '10');
          console.log(`Rate limited. Waiting ${retryAfter} seconds...`);
          await this.delay(retryAfter * 1000);
          retries--;
          continue;
        }

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();

        if (result.errors) {
          const errorMessages = result.errors.map(error => error.message).join(', ');
          throw new Error(`GraphQL errors: ${errorMessages}`);
        }

        return result.data;

      } catch (error) {
        retries--;
        if (retries === 0) {
          throw error;
        }
        console.log(`Request failed, ${retries} retries left...`);
        await this.delay(1000 * (4 - retries)); // Exponential backoff
      }
    }
  }

  async getProductByHandle(handle) {
    const query = `
      query getProductByHandle($handle: String!) {
        productByHandle(handle: $handle) {
          id
          title
          handle
          description
          productType
          vendor
          tags
          variants(first: 10) {
            edges {
              node {
                id
                sku
                price
                compareAtPrice
                barcode
                inventoryQuantity
                weight
                weightUnit
              }
            }
          }
          images(first: 10) {
            edges {
              node {
                id
                src
              }
            }
          }
          metafields(first: 10) {
            edges {
              node {
                id
                namespace
                key
                value
                type
              }
            }
          }
        }
      }
    `;

    const variables = { handle };
    const result = await this.executeQuery(query, variables);
    return result.productByHandle;
  }

  async createProduct(productData) {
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

    const variables = { input: productData };
    const result = await this.executeQuery(mutation, variables);

    if (result.productCreate.userErrors.length > 0) {
      const errors = result.productCreate.userErrors.map(error => `${error.field}: ${error.message}`).join(', ');
      throw new Error(`Product creation errors: ${errors}`);
    }

    return result.productCreate.product;
  }

  async updateProduct(productId, productData) {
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

    productData.id = productId;
    const variables = { input: productData };
    const result = await this.executeQuery(mutation, variables);

    if (result.productUpdate.userErrors.length > 0) {
      const errors = result.productUpdate.userErrors.map(error => `${error.field}: ${error.message}`).join(', ');
      throw new Error(`Product update errors: ${errors}`);
    }

    return result.productUpdate.product;
  }

  async createMedia(productId, mediaData) {
    const mutation = `
      mutation productCreateMedia($productId: ID!, $media: [CreateMediaInput!]!) {
        productCreateMedia(productId: $productId, media: $media) {
          media {
            id
            ... on MediaImage {
              image {
                id
                src
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const variables = {
      productId,
      media: mediaData
    };

    const result = await this.executeQuery(mutation, variables);

    if (result.productCreateMedia.userErrors.length > 0) {
      console.log('Media creation warnings:', result.productCreateMedia.userErrors);
    }

    return result.productCreateMedia.media;
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}