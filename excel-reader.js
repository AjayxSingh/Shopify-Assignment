import XLSX from 'xlsx';
import { config } from './config.js';

export class ExcelReader {
  constructor(filePath) {
    this.filePath = filePath;
    this.columnMappings = config.COLUMN_MAPPINGS;
  }

  readProducts() {
    try {
      const workbook = XLSX.readFile(this.filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert to JSON
      const data = XLSX.utils.sheet_to_json(worksheet);
      
      const products = [];
      for (const row of data) {
        const product = this.parseProductRow(row);
        if (product) {
          products.push(product);
        }
      }
      
      return products;
      
    } catch (error) {
      throw new Error(`Error reading Excel file: ${error.message}`);
    }
  }

  parseProductRow(row) {
    const handle = row[this.columnMappings.handle];
    const title = row[this.columnMappings.title];

    if (!handle || !title) {
      console.log('Skipping row - missing required fields (handle or title)');
      return null;
    }

    const productData = {
      handle: String(handle).trim(),
      title: String(title).trim(),
      descriptionHtml: String(row[this.columnMappings.description] || '').trim(),
      productType: String(row[this.columnMappings.productType] || '').trim(),
      vendor: String(row[this.columnMappings.vendor] || '').trim(),
      tags: this.parseTags(row[this.columnMappings.tags]),
      variants: [this.parseVariant(row)]
    };

    const metafields = this.parseMetafields(row);
    if (metafields) {
      productData.metafields = metafields;
    }

    return productData;
  }

  parseTags(tagsValue) {
    if (!tagsValue) return [];
    
    if (typeof tagsValue === 'string') {
      return tagsValue.split(',').map(tag => tag.trim()).filter(tag => tag);
    }
    
    return [];
  }

  parseVariant(row) {
    const price = row[this.columnMappings.price];
    const compareAtPrice = row[this.columnMappings.compareAtPrice];
    
    const variant = {
      sku: String(row[this.columnMappings.sku] || '').trim(),
      barcode: String(row[this.columnMappings.barcode] || '').trim(),
      inventoryQuantities: [
        {
          availableQuantity: parseInt(row[this.columnMappings.inventoryQuantity] || 0),
          locationId: 'gid://shopify/Location/1234567890' // Replace with actual location ID
        }
      ]
    };

    if (price !== undefined && price !== null) {
      variant.price = String(price);
    }

    if (compareAtPrice !== undefined && compareAtPrice !== null) {
      variant.compareAtPrice = String(compareAtPrice);
    }

    const weight = row[this.columnMappings.weight];
    const weightUnit = row[this.columnMappings.weightUnit] || 'kg';
    if (weight !== undefined && weight !== null) {
      variant.weight = parseFloat(weight);
      variant.weightUnit = weightUnit.toUpperCase();
    }

    return variant;
  }

  parseMetafields(row) {
    const namespace = row[this.columnMappings.metafieldNamespace];
    const key = row[this.columnMappings.metafieldKey];
    const value = row[this.columnMappings.metafieldValue];
    const valueType = row[this.columnMappings.metafieldType] || 'string';

    if (!namespace || !key || value === undefined || value === null) {
      return null;
    }

    return [{
      namespace: String(namespace).trim(),
      key: String(key).trim(),
      value: String(value).trim(),
      type: this.mapMetafieldType(valueType)
    }];
  }

  mapMetafieldType(valueType) {
    const typeMapping = {
      'string': 'single_line_text_field',
      'text': 'multi_line_text_field',
      'integer': 'number_integer',
      'decimal': 'number_decimal',
      'boolean': 'boolean',
      'date': 'date',
      'datetime': 'date_time',
      'json': 'json_string',
      'url': 'url',
      'color': 'color'
    };
    
    return typeMapping[valueType.toLowerCase()] || 'single_line_text_field';
  }
}