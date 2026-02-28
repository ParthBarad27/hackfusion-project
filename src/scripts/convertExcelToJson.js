const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

/**
 * Convert Excel files to JSON format
 * Supports multiple Excel files from Downloads folder
 */

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

const log = (message, color = 'reset') => {
  console.log(`${colors[color]}${message}${colors.reset}`);
};

/**
 * Convert Excel file to JSON
 */
const convertExcelToJson = (filePath, outputDir = 'c:/Dr.Engineer') => {
  try {
    log(`\n📂 Processing: ${path.basename(filePath)}`, 'cyan');
    
    if (!fs.existsSync(filePath)) {
      log(`❌ File not found: ${filePath}`, 'red');
      return null;
    }

    const workbook = xlsx.readFile(filePath);
    const result = {};

    workbook.SheetNames.forEach((sheetName) => {
      const worksheet = workbook.Sheets[sheetName];
      const data = xlsx.utils.sheet_to_json(worksheet);
      result[sheetName] = data;
      log(`  ✓ Sheet "${sheetName}": ${data.length} rows`, 'green');
    });

    // Save as JSON
    const fileName = path.basename(filePath, '.xlsx');
    const outputPath = path.join(outputDir, `${fileName}.json`);
    fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
    log(`  ✓ Saved to: ${outputPath}`, 'green');

    return result;
  } catch (error) {
    log(`  ❌ Error: ${error.message}`, 'red');
    return null;
  }
};

/**
 * Process Consumer Order History Excel
 */
const processConsumerOrders = () => {
  const files = [
    'c:/Users/parth/Downloads/Consumer Order History 1.xlsx',
    'c:/Users/parth/Downloads/Consumer Order History 1 (1).xlsx'
  ];

  let processed = false;
  for (const file of files) {
    if (fs.existsSync(file)) {
      const data = convertExcelToJson(file);
      if (data) processed = true;
      break;
    }
  }

  if (!processed) {
    log('⚠ No Consumer Order History file found', 'yellow');
  }
};

/**
 * Process Products Export Excel
 */
const processProductsExport = () => {
  const files = [
    'c:/Users/parth/Downloads/products-export (1).xlsx',
    'c:/Users/parth/Downloads/products-export.xlsx'
  ];

  let processed = false;
  for (const file of files) {
    if (fs.existsSync(file)) {
      const data = convertExcelToJson(file);
      if (data) processed = true;
      break;
    }
  }

  if (!processed) {
    log('⚠ No Products Export file found', 'yellow');
  }
};

/**
 * Main converter function
 */
const convertAllExcelFiles = () => {
  log('\n' + '='.repeat(60), 'blue');
  log('🔄 Excel to JSON Converter - Pharmacy Management System', 'blue');
  log('='.repeat(60), 'blue');

  processConsumerOrders();
  processProductsExport();

  log('\n' + '='.repeat(60), 'blue');
  log('✅ Conversion complete!', 'green');
  log('='.repeat(60), 'blue');
};

// Run if main module
if (require.main === module) {
  convertAllExcelFiles();
}

module.exports = { convertExcelToJson, convertAllExcelFiles };
