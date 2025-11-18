Shopify Product Import Script
Overview
A Node.js command-line tool for bulk importing and updating Shopify products from Excel/CSV files using the Shopify Admin GraphQL API.

Features
📊 Read product data from Excel (.xlsx) and CSV files

🚀 Create new products or update existing ones

💰 Handle product variants, pricing, and inventory

🖼️ Upload product images from URLs

🏷️ Manage product tags, types, and vendors

📦 Assign products to collections

⚡ Rate limiting with automatic retry

🛡️ Error handling and detailed reporting

Prerequisites
Node.js 16 or higher

Shopify store with Admin API access

Private app with product read/write permissions

Installation
Clone or download the project files

bash
cd shopify-product-importer
Install dependencies

bash
npm install
Configure environment

bash
cp .env.example .env
Edit .env file with your Shopify credentials:

bash
SHOPIFY_STORE_URL=your-store-name.myshopify.com
SHOPIFY_ACCESS_TOKEN=your-private-app-access-token
API_VERSION=2024-01
Getting Shopify Credentials
Create a Private App

Go to your Shopify Admin → Settings → Apps and sales channels

Click "Develop apps" → "Create an app"

Set app name and configure Admin API permissions:

Products: Read and write

Collections: Read and write

Generate access token

Get Store URL

Use your Shopify store domain (e.g., my-store.myshopify.com)

Do not include https://

Excel/CSV File Format
Required Columns
Handle - Unique product identifier (e.g., "red-tshirt-large")

Title - Product title

Price - Product price (numbers only)

Optional Columns
Description - Product description

Product Type - Category (e.g., "Apparel", "Electronics")

Vendor - Manufacturer or brand

Tags - Comma-separated tags

Image URL - Product image URL

Collection - Collection name to assign product to

Example Data
csv
Handle,Title,Description,Price,Product Type,Vendor,Tags,Image URL,Collection
tshirt-red,Cotton T-Shirt,Comfortable cotton t-shirt,29.99,Apparel,Fashion Co.,cotton,summer,https://example.com/tshirt.jpg,Apparel
mug-blue,Ceramic Mug,Beautiful blue mug,19.99,Homeware,Home Goods,kitchen,ceramic,https://example.com/mug.jpg,Kitchen
Usage
Basic Import
bash
node main.js products.xlsx
Import from CSV
bash
node main.js products.csv
Dry Run (Test without making changes)
bash
node main.js --dry-run products.xlsx
Verbose Logging
bash
node main.js --verbose products.xlsx
Output
The script provides real-time progress and a final summary:

text
🛍️  Shopify Product Sync Started
📊 Processing 25 products from: products.xlsx
✅ Created: 15 products
🔄 Updated: 8 products
❌ Errors: 2 products
⏱️  Time: 2m 15s
Error Handling
Validation Errors: Missing required fields, invalid prices

API Errors: Rate limits, authentication issues, network problems

Image Errors: Invalid URLs, failed uploads

Continues Processing: Individual errors don't stop entire import

Rate Limiting
The script automatically handles Shopify API rate limits:

Respects 2,000 API calls per minute

Implements exponential backoff for retries

Queues requests when limits are reached

Troubleshooting
Common Issues
Authentication Failed

Verify SHOPIFY_STORE_URL and SHOPIFY_ACCESS_TOKEN

Check app permissions in Shopify Admin

File Not Found

Ensure file path is correct

Check file extension (.xlsx or .csv)

Invalid Data Format

Verify required columns exist

Check price formatting (numbers only)

Ensure handles are unique

Rate Limiting

Script will automatically retry

Large files may take longer due to rate limits

Debug Mode
Enable detailed logging for troubleshooting:

bash
DEBUG=true node main.js products.xlsx
File Structure
text
shopify-product-importer/
├── main.js              # Main application entry point
├── shopify-client.js    # Shopify API communication
├── excel-reader.js      # Excel/CSV file processing
├── product-sync.js      # Product creation/update logic
├── config.js           # Configuration settings
├── .env               # Environment variables (create this)
└── package.json       # Dependencies
Support
For issues and questions:

Check the troubleshooting section above

Verify your Excel/CSV file format

Ensure Shopify app permissions are correct

Check the script output for specific error messages

License
This tool is provided as-is for Shopify store management.
