// Website Context Service - Provides inventory and website info to Groq
const mongoose = require('mongoose');
const Medicine = require('../models/Medicine');
const Order = require('../models/Order');

class WebsiteContextService {
  /**
   * Get comprehensive website context for the chatbot
   * Includes inventory, categories, features, and ordering info
   */
  async getWebsiteContext(userId = null) {
    try {
      const [medicines, categories, stats, userOrders] = await Promise.all([
        this.getPopularMedicines(),
        this.getCategories(),
        this.getInventoryStats(),
        userId ? this.getUserOrderStats(userId) : null
      ]);

      return this.buildContextString(medicines, categories, stats, userOrders);
    } catch (error) {
      console.error('Error building website context:', error);
      return this.getMinimalContext();
    }
  }

  /**
   * Get popular medicines with stock info
   */
  async getPopularMedicines() {
    try {
      const medicines = await Medicine.find({
        isActive: true,
        stockQuantity: { $gt: 0 }
      })
        .select('name dosage form price stockQuantity prescriptionRequired category')
        .limit(8)
        .sort({ stockQuantity: -1 });

      return medicines;
    } catch (error) {
      console.error('Error fetching medicines:', error);
      return [];
    }
  }

  /**
   * Get all medicine categories
   */
  async getCategories() {
    try {
      const categories = await Medicine.distinct('category', {
        isActive: true,
        stockQuantity: { $gt: 0 }
      });

      return categories.sort();
    } catch (error) {
      console.error('Error fetching categories:', error);
      return [];
    }
  }

  /**
   * Get inventory statistics
   */
  async getInventoryStats() {
    try {
      const stats = await Medicine.aggregate([
        { $match: { isActive: true } },
        {
          $facet: {
            total: [{ $count: 'count' }],
            inStock: [
              { $match: { stockQuantity: { $gt: 0 } } },
              { $count: 'count' }
            ],
            lowStock: [
              { $match: { $expr: { $lte: ['$stockQuantity', '$minStockLevel'] } } },
              { $count: 'count' }
            ],
            prescriptionRequired: [
              { $match: { prescriptionRequired: true } },
              { $count: 'count' }
            ],
            totalValue: [
              {
                $group: {
                  _id: null,
                  value: { $sum: { $multiply: ['$price', '$stockQuantity'] } }
                }
              }
            ]
          }
        }
      ]);

      return {
        totalMedicines: stats[0].total[0]?.count || 0,
        inStock: stats[0].inStock[0]?.count || 0,
        lowStock: stats[0].lowStock[0]?.count || 0,
        prescriptionRequired: stats[0].prescriptionRequired[0]?.count || 0,
        inventoryValue: stats[0].totalValue[0]?.value || 0
      };
    } catch (error) {
      console.error('Error fetching inventory stats:', error);
      return {};
    }
  }

  /**
   * Get user's order history stats
   */
  async getUserOrderStats(userId) {
    try {
      const userObjectId = mongoose.Types.ObjectId.isValid(userId) ? 
        new mongoose.Types.ObjectId(userId) : userId;
      
      const orders = await Order.aggregate([
        { $match: { userId: userObjectId } },
        {
          $facet: {
            total: [{ $count: 'count' }],
            completed: [
              { $match: { status: 'delivered' } },
              { $count: 'count' }
            ],
            pending: [
              { $match: { status: { $in: ['pending', 'processing', 'dispatched'] } } },
              { $count: 'count' }
            ]
          }
        }
      ]);

      return {
        totalOrders: orders[0].total[0]?.count || 0,
        completedOrders: orders[0].completed[0]?.count || 0,
        pendingOrders: orders[0].pending[0]?.count || 0
      };
    } catch (error) {
      console.error('Error fetching user order stats:', error);
      return {};
    }
  }

  /**
   * Build context string for system prompt
   */
  buildContextString(medicines, categories, stats, userOrders) {
    let context = `\n\n=== MEDSYNC PHARMACY INVENTORY & WEBSITE INFO ===\n`;

    // Website Features
    context += `\nWEBSITE FEATURES:\n`;
    context += `✓ Voice-based medicine ordering (just speak what you need)\n`;
    context += `✓ Prescription upload and AI analysis\n`;
    context += `✓ Real-time inventory tracking\n`;
    context += `✓ Same-day delivery available for select areas\n`;
    context += `✓ Generic medicine alternatives\n`;
    context += `✓ Medicine safety verification\n`;
    context += `✓ Refill reminders\n`;

    // Inventory Overview
    context += `\nINVENTORY OVERVIEW:\n`;
    context += `Total medicines available: ${stats.inStock || 0} (out of ${stats.totalMedicines || 0})\n`;
    context += `Prescription medicines: ${stats.prescriptionRequired || 0}\n`;
    context += `Estimated inventory value: ₹${(stats.inventoryValue || 0).toFixed(2)}\n`;

    // Available Categories
    if (categories.length > 0) {
      context += `\nAVAILABLE CATEGORIES:\n`;
      context += categories.slice(0, 15).map(cat => `• ${cat}`).join('\n') + '\n';
      if (categories.length > 15) {
        context += `• ...and ${categories.length - 15} more\n`;
      }
    }

    // Popular/In-Stock Medicines
    if (medicines.length > 0) {
      context += `\nPOPULAR MEDICINES IN STOCK (with details for quick reference):\n`;
      medicines.slice(0, 8).forEach(med => {
        const rxLabel = med.prescriptionRequired ? ' [Rx Required]' : '';
        context += `• ${med.name} (${med.dosage || 'N/A'} ${med.form}) - ₹${med.price} - ${med.stockQuantity} in stock${rxLabel}\n`;
      });
      if (medicines.length > 15) {
        context += `...and ${medicines.length - 15} more available\n`;
      }
    }

    // User Order History
    if (userOrders) {
      context += `\nUSER ORDER HISTORY:\n`;
      context += `Total orders: ${userOrders.totalOrders}\n`;
      context += `Completed orders: ${userOrders.completedOrders}\n`;
      context += `Pending orders: ${userOrders.pendingOrders}\n`;
    }

    // Ordering Instructions
    context += `\nORDERING INSTRUCTIONS FOR CHATBOT:\n`;
    context += `1. When user asks for medicines, check the inventory list above\n`;
    context += `2. Mention availability, price, and if prescription is required\n`;
    context += `3. Suggest alternatives from the same category if requested item is unavailable\n`;
    context += `4. Recommend uploading prescription for [Rx Required] medicines\n`;
    context += `5. Always confirm order details before finalizing\n`;
    context += `6. Provide accurate stock information from the list above\n`;

    // Delivery information
    context += `\nDELIVERY & PAYMENT:\n`;
    context += `• Free delivery on orders above ₹500\n`;
    context += `• Standard delivery: 2-4 hours (select areas)\n`;
    context += `• Payment: COD, Credit/Debit Card, Digital Wallets\n`;
    context += `• Secure packaging with temperature control for sensitive medicines\n`;

    context += `\n=== END WEBSITE CONTEXT ===\n`;

    return context;
  }

  /**
   * Get minimal context as fallback
   */
  getMinimalContext() {
    return `\n\n=== MEDSYNC PHARMACY INFO ===\n
FEATURES: Voice ordering, Prescription upload, Real-time inventory, Same-day delivery, Generic alternatives, Safety checks

ORDERING: Have a medicine name ready and tell us the quantity. We'll check availability and pricing in real-time. 

DELIVERY: Free delivery on orders above ₹500. Standard delivery 2-4 hours in select areas.

IMPORTANT: For prescription medicines ([Rx]), you need to upload your doctor's prescription.
\n=== END INFO ===\n`;
  }
}

module.exports = new WebsiteContextService();
