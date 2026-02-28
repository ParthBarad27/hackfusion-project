const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

/**
 * Company Information - Update these with your actual details
 */
const COMPANY_INFO = {
  name: 'MediSync Pharmacy',
  address: '123 Healthcare Street, Medical District\nMumbai, Maharashtra - 400001',
  gstin: '27AABCU9603R1ZX',  // Example GSTIN (Update with your actual GSTIN)
  phone: '+91-22-12345678',
  email: 'support@medisync.com',
  website: 'www.medisync.com',
};

/**
 * Generate a GST-compliant invoice PDF
 * @param {Object} order - Order object with populated items
 * @param {Object} user - User object
 * @param {string} invoiceUrl - Public URL to access the invoice
 * @returns {Promise<string>} - Path to generated PDF
 */
async function generateInvoice(order, user, invoiceUrl) {
  return new Promise(async (resolve, reject) => {
    try {
      // Create invoices directory if it doesn't exist
      const invoicesDir = path.join(__dirname, '../../uploads/invoices');
      if (!fs.existsSync(invoicesDir)) {
        fs.mkdirSync(invoicesDir, { recursive: true });
      }

      // Generate filename
      const filename = `INV_${order.orderId}_${Date.now()}.pdf`;
      const filepath = path.join(invoicesDir, filename);

      // Generate QR code as data URL
      const qrDataUrl = await QRCode.toDataURL(invoiceUrl);

      // Create PDF document
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const stream = fs.createWriteStream(filepath);
      doc.pipe(stream);

      // Header Section
      doc.fontSize(24).font('Helvetica-Bold').text('TAX INVOICE', { align: 'center' });
      doc.moveDown(0.5);

      // Company Details (Left)
      doc.fontSize(12).font('Helvetica-Bold').text(COMPANY_INFO.name, 50, 100);
      doc.fontSize(9).font('Helvetica')
        .text(COMPANY_INFO.address, 50, 115)
        .text(`${COMPANY_INFO.city}, ${COMPANY_INFO.state} - ${COMPANY_INFO.pincode}`, 50, 128)
        .text(`GSTIN: ${COMPANY_INFO.gstin}`, 50, 141)
        .text(`Phone: ${COMPANY_INFO.phone}`, 50, 154)
        .text(`Email: ${COMPANY_INFO.email}`, 50, 167);

      // Invoice Details (Right)
      const rightX = 350;
      doc.fontSize(10).font('Helvetica-Bold').text('Invoice No:', rightX, 100);
      doc.font('Helvetica').text(order.orderId, rightX + 80, 100);
      
      doc.font('Helvetica-Bold').text('Invoice Date:', rightX, 115);
      doc.font('Helvetica').text(new Date(order.createdAt).toLocaleDateString('en-IN'), rightX + 80, 115);
      
      doc.font('Helvetica-Bold').text('Order ID:', rightX, 130);
      doc.font('Helvetica').text(order._id.toString().slice(-8), rightX + 80, 130);
      
      doc.font('Helvetica-Bold').text('Payment Method:', rightX, 145);
      doc.font('Helvetica').text(order.paymentMethod.toUpperCase(), rightX + 80, 145);

      // Horizontal line
      doc.moveTo(50, 190).lineTo(545, 190).stroke();

      // Billing To Section
      doc.fontSize(11).font('Helvetica-Bold').text('Billing To:', 50, 200);
      doc.fontSize(9).font('Helvetica')
        .text(user.name || 'N/A', 50, 215)
        .text(user.email || 'N/A', 50, 228)
        .text(user.phone || 'N/A', 50, 241);

      if (order.shippingAddress) {
        doc.text(order.shippingAddress.street || '', 50, 254);
        doc.text(
          `${order.shippingAddress.city || ''}, ${order.shippingAddress.state || ''} - ${order.shippingAddress.pincode || ''}`,
          50,
          267
        );
      }

      // Items Table Header
      const tableTop = 310;
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Sr.', 50, tableTop);
      doc.text('Item Description', 80, tableTop);
      doc.text('Qty', 320, tableTop);
      doc.text('Unit Price', 370, tableTop);
      doc.text('GST', 440, tableTop);
      doc.text('Amount', 490, tableTop);

      // Table header line
      doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).stroke();

      // Items
      let yPosition = tableTop + 25;
      const items = order.items || [];
      
      items.forEach((item, index) => {
        const medicine = item.medicineId || {};
        const itemTotal = item.price * item.quantity;
        
        doc.fontSize(9).font('Helvetica');
        doc.text(`${index + 1}.`, 50, yPosition);
        doc.text(medicine.name || 'N/A', 80, yPosition, { width: 220 });
        doc.text(item.quantity, 320, yPosition);
        doc.text(`₹${item.price.toFixed(2)}`, 370, yPosition);
        doc.text('18%', 440, yPosition);
        doc.text(`₹${itemTotal.toFixed(2)}`, 490, yPosition);
        
        yPosition += 20;
        
        // Add new page if needed
        if (yPosition > 700) {
          doc.addPage();
          yPosition = 50;
        }
      });

      // Summary Section
      yPosition += 20;
      doc.moveTo(50, yPosition).lineTo(545, yPosition).stroke();
      yPosition += 15;

      const summaryX = 400;
      doc.fontSize(10).font('Helvetica');
      
      doc.text('Subtotal:', summaryX, yPosition);
      doc.text(`₹${order.subtotal.toFixed(2)}`, 490, yPosition);
      yPosition += 18;
      
      doc.text('GST (18%):', summaryX, yPosition);
      doc.text(`₹${order.gst.toFixed(2)}`, 490, yPosition);
      yPosition += 18;
      
      doc.text('Delivery Charges:', summaryX, yPosition);
      doc.text(`₹${order.deliveryCharge.toFixed(2)}`, 490, yPosition);
      yPosition += 18;
      
      doc.moveTo(390, yPosition).lineTo(545, yPosition).stroke();
      yPosition += 10;
      
      doc.fontSize(12).font('Helvetica-Bold');
      doc.text('Total Amount:', summaryX, yPosition);
      doc.text(`₹${order.total.toFixed(2)}`, 490, yPosition);

      // QR Code Section (Bottom Right)
      const qrY = doc.page.height - 150;
      doc.fontSize(8).font('Helvetica').text('Scan QR to view invoice online:', 400, qrY - 15);
      
      // Add QR code image
      const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');
      doc.image(qrBuffer, 420, qrY, { width: 80, height: 80 });

      // Footer
      const footerY = doc.page.height - 60;
      doc.fontSize(8).font('Helvetica-Oblique')
        .text('This is a computer-generated invoice and does not require a signature.', 50, footerY, {
          align: 'center',
          width: 495,
        });
      
      doc.fontSize(7).text(
        `Generated on: ${new Date().toLocaleString('en-IN')}`,
        50,
        footerY + 15,
        { align: 'center', width: 495 }
      );

      // Terms & Conditions
      doc.fontSize(7).font('Helvetica')
        .text('Terms & Conditions: Please retain this invoice for your records. For queries, contact support.', 50, footerY + 30, {
          align: 'center',
          width: 495,
        });

      // Finalize PDF
      doc.end();

      stream.on('finish', () => {
        console.log('✅ [INVOICE] PDF generated:', filename);
        resolve(`invoices/${filename}`);
      });

      stream.on('error', (err) => {
        console.error('❌ [INVOICE] PDF generation failed:', err);
        reject(err);
      });
    } catch (error) {
      console.error('❌ [INVOICE] Error generating invoice:', error);
      reject(error);
    }
  });
}

module.exports = {
  generateInvoice,
  COMPANY_INFO,
};
