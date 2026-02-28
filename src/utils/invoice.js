const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Ensure invoice directory exists
const invoiceDir = 'uploads/invoices';
if (!fs.existsSync(invoiceDir)) {
  fs.mkdirSync(invoiceDir, { recursive: true });
}

// Prompt 43: Generate Invoice PDF
const generateInvoicePDF = async (orderData) => {
  try {
    // Generate unique invoice filename
    const invoiceNumber = `INV_${orderData.orderId}`;
    const filename = `${invoiceNumber}_${Date.now()}.pdf`;
    const filepath = path.join(invoiceDir, filename);

    // Create PDF document
    const doc = new PDFDocument({ margin: 35, size: 'A4' });
    const stream = fs.createWriteStream(filepath);

    doc.pipe(stream);

    // ============ PREMIUM HEADER SECTION ============
    // Top decorative bar
    doc.rect(35, 35, 525, 4).fill('#0c45b3');
    
    // Company branding section with better spacing
    doc.fillColor('#0c45b3').fontSize(24).font('Helvetica-Bold').text('Dr.Engineer Pharmacy', 50, 55);
    doc.fillColor('#1a7a3c').fontSize(11).font('Helvetica')
      .text('Premium Online Medicine Delivery', 50, 82);
    
    // Horizontal line under header
    doc.moveTo(50, 105).lineTo(560, 105).strokeColor('#dddddd').lineWidth(1).stroke();
    
    // Company contact info - Right aligned
    doc.fillColor('#666666').fontSize(8).font('Helvetica');
    doc.text('support@drengineer.com | +91 123-456-7890', 350, 55, { align: 'right', width: 175 });
    doc.text('Medical District, Mumbai - 400072', 350, 68, { align: 'right', width: 175 });

    // ============ INVOICE INFO SECTION - TWO COLUMN LAYOUT ============
    const infoTop = 125;
    
    // Left box - Invoice Details
    doc.rect(50, infoTop, 235, 75).stroke('#e8e8e8');
    doc.fillColor('#0c45b3').fontSize(10).font('Helvetica-Bold').text('INVOICE DETAILS', 60, infoTop + 8);
    
    doc.fillColor('#333333').fontSize(9).font('Helvetica');
    doc.text(`Invoice No.`, 60, infoTop + 22, { continued: true });
    doc.fillColor('#0c45b3').font('Helvetica-Bold').text(`${invoiceNumber}`);
    
    doc.fillColor('#333333').font('Helvetica').text(`Order ID`, 60, infoTop + 35, { continued: true });
    doc.fillColor('#333333').text(`${orderData.orderId}`);
    
    doc.fillColor('#666666').text(`Date: ${new Date(orderData.createdAt).toLocaleDateString('en-IN')}`, 60, infoTop + 48);
    doc.fillColor('#666666').text(`Time: ${new Date(orderData.createdAt).toLocaleTimeString('en-IN')}`, 60, infoTop + 60);
    
    // Right box - Bill To
    doc.rect(315, infoTop, 235, 75).stroke('#e8e8e8');
    doc.fillColor('#0c45b3').fontSize(10).font('Helvetica-Bold').text('BILL TO', 325, infoTop + 8);
    
    doc.fillColor('#333333').fontSize(9).font('Helvetica-Bold').text(orderData.user.name, 325, infoTop + 22);
    doc.fillColor('#666666').fontSize(9).font('Helvetica');
    doc.text(orderData.user.email, 325, infoTop + 35);
    doc.text(orderData.user.phone, 325, infoTop + 48);
    if (orderData.user.address) {
      // Handle both string and object address formats
      let addressText = '';
      if (typeof orderData.user.address === 'string') {
        addressText = orderData.user.address;
      } else if (typeof orderData.user.address === 'object') {
        // Format address object as string
        addressText = `${orderData.user.address.street}, ${orderData.user.address.city}, ${orderData.user.address.state} ${orderData.user.address.pincode}`;
      }
      doc.text(addressText.substring(0, 40) + (addressText.length > 40 ? '...' : ''), 325, infoTop + 61, { width: 220 });
    }

    // ============ MEDICINES TABLE - PREMIUM DESIGN ============
    const tableTop = 215;
    const colW = { item: 160, dosage: 85, qty: 65, price: 75, total: 85 };
    const col1 = 50, col2 = col1 + colW.item, col3 = col2 + colW.dosage, col4 = col3 + colW.qty, col5 = col4 + colW.price;

    // Table header with gradient-like effect (dark blue background)
    doc.rect(50, tableTop, 500, 25).fill('#0c45b3');
    doc.fillColor('white').fontSize(10).font('Helvetica-Bold');
    doc.text('MEDICINE', col1, tableTop + 7, { width: colW.item - 5 });
    doc.text('DOSAGE', col2, tableTop + 7, { width: colW.dosage - 5 });
    doc.text('QTY', col3, tableTop + 7, { width: colW.qty - 5, align: 'center' });
    doc.text('UNIT PRICE', col4, tableTop + 7, { width: colW.price - 5, align: 'right' });
    doc.text('TOTAL', col5, tableTop + 7, { width: colW.total - 5, align: 'right' });

    // Items with alternating row colors
    doc.fontSize(9).font('Helvetica');
    let itemTop = tableTop + 30;
    let itemIndex = 0;

    orderData.items.forEach((item) => {
      const itemTotal = item.price * item.quantity;
      const rowHeight = 20;

      // Alternating row backgrounds for readability
      if (itemIndex % 2 === 0) {
        doc.rect(50, itemTop, 500, rowHeight).fill('#f8f8f8');
      }

      doc.fillColor('#333333').font('Helvetica');
      doc.text(item.medicine.name.substring(0, 30), col1, itemTop + 5, { width: colW.item - 5 });
      doc.text(item.dosage || '-', col2, itemTop + 5, { width: colW.dosage - 5 });
      doc.text(item.quantity.toString(), col3, itemTop + 5, { width: colW.qty - 5, align: 'center' });
      doc.text(`₹${item.price.toFixed(2)}`, col4, itemTop + 5, { width: colW.price - 5, align: 'right' });
      doc.fillColor('#0c45b3').font('Helvetica-Bold').text(`₹${itemTotal.toFixed(2)}`, col5, itemTop + 5, { width: colW.total - 5, align: 'right' });

      itemTop += rowHeight;
      itemIndex++;
    });

    // Table border
    doc.moveTo(50, itemTop).lineTo(550, itemTop).strokeColor('#0c45b3').lineWidth(2).stroke();

    // ============ PREMIUM TOTALS SECTION ============
    const totalsTop = itemTop + 20;
    const summaryWidth = 200;
    const summaryLeft = 350;

    // Summary box
    doc.rect(summaryLeft, totalsTop, summaryWidth, 110).stroke('#e8e8e8');
    
    // Subtotal
    doc.fillColor('#666666').fontSize(9).font('Helvetica').text('Subtotal:', summaryLeft + 15, totalsTop + 10);
    doc.fillColor('#333333').fontSize(10).font('Helvetica-Bold').text(`₹${orderData.subtotal.toFixed(2)}`, summaryLeft + 120, totalsTop + 10, { align: 'right', width: 65 });

    // GST
    doc.fillColor('#666666').fontSize(9).font('Helvetica').text('GST (12%):', summaryLeft + 15, totalsTop + 28);
    doc.fillColor('#333333').fontSize(10).font('Helvetica-Bold').text(`₹${orderData.gst.toFixed(2)}`, summaryLeft + 120, totalsTop + 28, { align: 'right', width: 65 });

    // Delivery
    doc.fillColor('#666666').fontSize(9).font('Helvetica').text('Delivery Charge:', summaryLeft + 15, totalsTop + 46);
    doc.fillColor('#333333').fontSize(10).font('Helvetica-Bold').text(`₹${orderData.deliveryCharge.toFixed(2)}`, summaryLeft + 120, totalsTop + 46, { align: 'right', width: 65 });

    // Separator
    doc.moveTo(summaryLeft + 10, totalsTop + 62).lineTo(summaryLeft + summaryWidth - 10, totalsTop + 62).strokeColor('#1a7a3c').lineWidth(2).stroke();

    // Total Amount - Premium highlighted box
    doc.fillColor('#1a7a3c').fontSize(11).font('Helvetica-Bold').text('TOTAL AMOUNT:', summaryLeft + 15, totalsTop + 72);
    doc.fillColor('white').fontSize(13).font('Helvetica-Bold').text(`₹${orderData.total.toFixed(2)}`, summaryLeft + 120, totalsTop + 70, { align: 'right', width: 65 });

    // ============ PAYMENT SECTION ============
    const paymentTop = totalsTop + 125;
    
    doc.rect(50, paymentTop, 500, 65).stroke('#e8e8e8');
    doc.fillColor('#0c45b3').fontSize(10).font('Helvetica-Bold').text('PAYMENT INFORMATION', 60, paymentTop + 10);
    
    if (orderData.payment) {
      const statusColor = orderData.payment.status.toLowerCase() === 'paid' ? '#1a7a3c' : '#b35a00';
      
      doc.fillColor('#666666').fontSize(9).font('Helvetica').text('Status:', 60, paymentTop + 28);
      doc.fillColor(statusColor).font('Helvetica-Bold').text(orderData.payment.status.toUpperCase(), 150, paymentTop + 28);

      doc.fillColor('#666666').font('Helvetica').text('Payment Method:', 60, paymentTop + 43);
      doc.fillColor('#333333').text(orderData.payment.paymentMethod || 'Online Transfer', 150, paymentTop + 43);
      
      if (orderData.payment.razorpayPaymentId) {
        doc.text(`Transaction ID:`, 60, paymentTop + 58, { continued: true, width: 85 });
        doc.fillColor('#666666').fontSize(8).text(orderData.payment.razorpayPaymentId, 150, paymentTop + 58, { width: 350 });
      }
    } else {
      doc.fillColor('#b35a00').fontSize(9).font('Helvetica-Bold').text('PENDING', 150, paymentTop + 28);
    }

    // ============ FOOTER - PREMIUM DESIGN ============
    const footerY = 740;
    
    // Top border
    doc.moveTo(35, footerY).lineTo(560, footerY).strokeColor('#0c45b3').lineWidth(2).stroke();
    
    // Thank you message
    doc.fillColor('#333333').fontSize(10).font('Helvetica-Bold').text('Thank you for your trust!', 50, footerY + 8, { align: 'left' });
    
    // Contact info in footer
    doc.fillColor('#666666').fontSize(8).font('Helvetica');
    doc.text('For support: support@drengineer.com | +91-123-456-7890', 50, footerY + 25, { align: 'left' });
    doc.text('Visit us: www.drengineer.com', 50, footerY + 35, { align: 'left' });
    
    // Generated date at bottom right
    doc.fillColor('#999999').fontSize(7).font('Helvetica').text(`Generated: ${new Date().toLocaleString('en-IN')}`, 350, footerY + 30, { align: 'right', width: 210 });

    // Finalize PDF
    doc.end();

    // Wait for PDF to be written
    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    // Return file URL
    return `/uploads/invoices/${filename}`;
  } catch (error) {
    console.error('Error generating invoice PDF:', error);
    throw error;
  }
};

// Format order data for invoice
const formatOrderForInvoice = (order, user, payment) => {
  return {
    orderId: order.orderId,
    createdAt: order.createdAt,
    user: {
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address
    },
    items: order.items.map(item => ({
      medicine: {
        name: item.medicineId.name || 'Unknown'
      },
      dosage: item.dosage || '',
      quantity: item.quantity,
      price: item.price
    })),
    subtotal: order.subtotal,
    gst: order.gst,
    deliveryCharge: order.deliveryCharge,
    total: order.total,
    payment: payment ? {
      status: payment.status,
      razorpayPaymentId: payment.razorpayPaymentId,
      paymentMethod: payment.paymentMethod
    } : null
  };
};

/**
 * Upload invoice PDF to Cloudinary and get a public image URL.
 * Cloudinary auto-converts PDF page 1 to an image when resource_type='image'.
 * @param {string} pdfRelativePath - Relative path like /uploads/invoices/INV_xxx.pdf
 * @returns {Promise<{imageUrl: string, publicId: string}>}
 */
const uploadInvoiceToCloudinary = async (pdfRelativePath) => {
  try {
    const { uploadToCloudinary } = require('../config/cloudinary');
    const absolutePath = path.resolve(
      pdfRelativePath.startsWith('/') ? pdfRelativePath.slice(1) : pdfRelativePath
    );

    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Invoice PDF not found at: ${absolutePath}`);
    }

    // Upload PDF to Cloudinary as 'image' — Cloudinary renders page 1 as image
    const result = await uploadToCloudinary(absolutePath, {
      folder: 'klugmed/invoices',
      resource_type: 'image',
      format: 'png',
      transformation: [
        { width: 1200, quality: 'auto:best' }
      ],
    });

    console.log('☁️ Invoice uploaded to Cloudinary:', result.secure_url);
    return {
      imageUrl: result.secure_url,
      publicId: result.public_id,
    };
  } catch (error) {
    console.error('❌ Error uploading invoice to Cloudinary:', error.message);
    throw error;
  }
};

module.exports = {
  generateInvoicePDF,
  formatOrderForInvoice,
  uploadInvoiceToCloudinary,
};