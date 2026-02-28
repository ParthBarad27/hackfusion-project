const Cart = require('../models/Cart');
const Medicine = require('../models/Medicine');
const { successResponse, errorResponse } = require('../utils/responseHandler');

/**
 * @desc    Get user's cart
 * @route   GET /api/v1/cart
 * @access  Private
 */
exports.getCart = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;
    
    if (!userId) {
      return errorResponse(res, 'Please login to view cart', 401);
    }

    let cart = await Cart.findOne({ userId }).populate('items.medicineId', 'name price genericName form dosage category imageUrl stockQuantity');

    // Create empty cart if doesn't exist
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }

    successResponse(res, {
      cart,
      itemCount: cart.itemCount,
      total: cart.total
    }, 'Cart retrieved successfully');
  } catch (error) {
    console.error('Error getting cart:', error);
    errorResponse(res, 'Error retrieving cart', 500, error.message);
  }
};

/**
 * @desc    Add item to cart
 * @route   POST /api/v1/cart/add
 * @access  Private
 */
exports.addToCart = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;
    const { medicineId, quantity = 1, dosage, frequency } = req.body;

    if (!userId) {
      return errorResponse(res, 'Please login to add items to cart', 401);
    }

    if (!medicineId) {
      return errorResponse(res, 'Medicine ID is required', 400);
    }

    // Find medicine
    const medicine = await Medicine.findById(medicineId);
    if (!medicine) {
      return errorResponse(res, 'Medicine not found', 404);
    }

    if (!medicine.isActive) {
      return errorResponse(res, 'This medicine is currently unavailable', 400);
    }

    if (medicine.stockQuantity < quantity) {
      return errorResponse(res, `Only ${medicine.stockQuantity} units available in stock`, 400);
    }

    // Find or create cart
    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }

    // Check if medicine already in cart
    const existingItemIndex = cart.items.findIndex(
      item => item.medicineId.toString() === medicineId
    );

    if (existingItemIndex > -1) {
      // Update quantity
      const newQuantity = cart.items[existingItemIndex].quantity + quantity;
      
      if (medicine.stockQuantity < newQuantity) {
        return errorResponse(res, `Cannot add more. Only ${medicine.stockQuantity} units available`, 400);
      }

      cart.items[existingItemIndex].quantity = newQuantity;
      cart.items[existingItemIndex].price = medicine.price;
      if (dosage) cart.items[existingItemIndex].dosage = dosage;
      if (frequency) cart.items[existingItemIndex].frequency = frequency;
    } else {
      // Add new item
      cart.items.push({
        medicineId: medicine._id,
        quantity,
        price: medicine.price,
        dosage: dosage || medicine.dosage,
        frequency
      });
    }

    await cart.save();

    // Populate and return
    cart = await Cart.findById(cart._id).populate('items.medicineId', 'name price genericName form dosage category imageUrl stockQuantity');

    successResponse(res, {
      cart,
      itemCount: cart.itemCount,
      total: cart.total
    }, 'Item added to cart successfully');
  } catch (error) {
    console.error('Error adding to cart:', error);
    errorResponse(res, 'Error adding item to cart', 500, error.message);
  }
};

/**
 * @desc    Update cart item quantity
 * @route   PUT /api/v1/cart/update/:medicineId
 * @access  Private
 */
exports.updateCartItem = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;
    const { medicineId } = req.params;
    const { quantity } = req.body;

    if (!userId) {
      return errorResponse(res, 'Please login to update cart', 401);
    }

    if (!quantity || quantity < 1) {
      return errorResponse(res, 'Quantity must be at least 1', 400);
    }

    // Find cart
    let cart = await Cart.findOne({ userId });
    if (!cart) {
      return errorResponse(res, 'Cart not found', 404);
    }

    // Find item in cart
    const itemIndex = cart.items.findIndex(
      item => item.medicineId.toString() === medicineId
    );

    if (itemIndex === -1) {
      return errorResponse(res, 'Item not found in cart', 404);
    }

    // Check stock availability
    const medicine = await Medicine.findById(medicineId);
    if (!medicine) {
      return errorResponse(res, 'Medicine not found', 404);
    }

    if (medicine.stockQuantity < quantity) {
      return errorResponse(res, `Only ${medicine.stockQuantity} units available`, 400);
    }

    // Update quantity
    cart.items[itemIndex].quantity = quantity;
    cart.items[itemIndex].price = medicine.price;

    await cart.save();

    // Populate and return
    cart = await Cart.findById(cart._id).populate('items.medicineId', 'name price genericName form dosage category imageUrl stockQuantity');

    successResponse(res, {
      cart,
      itemCount: cart.itemCount,
      total: cart.total
    }, 'Cart updated successfully');
  } catch (error) {
    console.error('Error updating cart:', error);
    errorResponse(res, 'Error updating cart item', 500, error.message);
  }
};

/**
 * @desc    Remove item from cart
 * @route   DELETE /api/v1/cart/remove/:medicineId
 * @access  Private
 */
exports.removeFromCart = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;
    const { medicineId } = req.params;

    if (!userId) {
      return errorResponse(res, 'Please login to modify cart', 401);
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) {
      return errorResponse(res, 'Cart not found', 404);
    }

    // Remove item
    cart.items = cart.items.filter(
      item => item.medicineId.toString() !== medicineId
    );

    await cart.save();

    // Populate and return
    cart = await Cart.findById(cart._id).populate('items.medicineId', 'name price genericName form dosage category imageUrl stockQuantity');

    successResponse(res, {
      cart,
      itemCount: cart.itemCount,
      total: cart.total
    }, 'Item removed from cart successfully');
  } catch (error) {
    console.error('Error removing from cart:', error);
    errorResponse(res, 'Error removing item from cart', 500, error.message);
  }
};

/**
 * @desc    Clear entire cart
 * @route   DELETE /api/v1/cart/clear
 * @access  Private
 */
exports.clearCart = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;

    if (!userId) {
      return errorResponse(res, 'Please login to clear cart', 401);
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) {
      return successResponse(res, { cart: { items: [], itemCount: 0, total: 0 } }, 'Cart is already empty');
    }

    cart.items = [];
    await cart.save();

    successResponse(res, {
      cart,
      itemCount: 0,
      total: 0
    }, 'Cart cleared successfully');
  } catch (error) {
    console.error('Error clearing cart:', error);
    errorResponse(res, 'Error clearing cart', 500, error.message);
  }
};

/**
 * @desc    Sync cart after login
 * @route   POST /api/v1/cart/sync
 * @access  Private
 */
exports.syncCart = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;
    const { localCartItems } = req.body;

    if (!userId) {
      return errorResponse(res, 'Please login to sync cart', 401);
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }

    // Merge local cart items with server cart
    if (localCartItems && Array.isArray(localCartItems) && localCartItems.length > 0) {
      for (const localItem of localCartItems) {
        const existingIndex = cart.items.findIndex(
          item => item.medicineId.toString() === localItem.medicineId
        );

        if (existingIndex > -1) {
          // Update quantity (take max of both)
          cart.items[existingIndex].quantity = Math.max(
            cart.items[existingIndex].quantity,
            localItem.quantity
          );
        } else {
          // Add new item
          cart.items.push(localItem);
        }
      }

      await cart.save();
    }

    // Populate and return
    cart = await Cart.findById(cart._id).populate('items.medicineId', 'name price genericName form dosage category imageUrl stockQuantity');

    successResponse(res, {
      cart,
      itemCount: cart.itemCount,
      total: cart.total
    }, 'Cart synced successfully');
  } catch (error) {
    console.error('Error syncing cart:', error);
    errorResponse(res, 'Error syncing cart', 500, error.message);
  }
};
