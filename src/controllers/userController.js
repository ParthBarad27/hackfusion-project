const User = require('../models/User');
const { successResponse, errorResponse } = require('../utils/responseHandler');

/**
 * @desc    Get current user profile
 * @route   GET /api/v1/users/me
 * @access  Private
 */
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    successResponse(res, user, 'Profile fetched successfully');
  } catch (error) {
    errorResponse(res, 'Error fetching profile', 500, error.message);
  }
};

/**
 * @desc    Update user profile
 * @route   PUT /api/v1/users/me
 * @access  Private
 */
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, address, preferredLanguage } = req.body;

    // Validate inputs
    if (name && name.trim().length === 0) {
      return errorResponse(res, 'Name cannot be empty', 400);
    }

    if (phone) {
      // Accept +91 or 91 prefix, strip it, then validate 10 digits
      const rawPhone = String(phone).replace(/[\s\-\.\(\)]/g, '').replace(/^(\+?91)/, '');
      if (!/^[6-9]\d{9}$/.test(rawPhone)) {
        return errorResponse(res, 'Please provide a valid 10-digit phone number', 400);
      }
      phone = rawPhone;
      
      // Check if phone already exists for another user
      const phoneExists = await User.findOne({ phone, _id: { $ne: req.user.id } });
      if (phoneExists) {
        return errorResponse(res, 'Phone number already in use by another user', 400);
      }
    }

    if (preferredLanguage) {
      const validLanguages = ['english', 'hindi', 'gujarati', 'marathi', 'tamil', 'telugu', 'kannada', 'bengali'];
      if (!validLanguages.includes(preferredLanguage)) {
        return errorResponse(res, `Preferred language must be one of: ${validLanguages.join(', ')}`, 400);
      }
    }

    // Build update object
    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (preferredLanguage) updateData.preferredLanguage = preferredLanguage;
    if (address) updateData.address = address;

    // Update user
    const user = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      {
        new: true,
        runValidators: true
      }
    );

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    successResponse(res, user, 'Profile updated successfully');
  } catch (error) {
    // Handle duplicate key errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return errorResponse(res, `${field} already in use`, 400);
    }

    errorResponse(res, 'Error updating profile', 500, error.message);
  }
};

/**
 * @desc    Change user password
 * @route   PUT /api/v1/users/me/password
 * @access  Private
 */
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // Validate input
    if (!currentPassword || !newPassword || !confirmPassword) {
      return errorResponse(res, 'Please provide current password and new password', 400);
    }

    if (newPassword !== confirmPassword) {
      return errorResponse(res, 'New password and confirm password do not match', 400);
    }

    if (newPassword.length < 6) {
      return errorResponse(res, 'New password must be at least 6 characters long', 400);
    }

    const user = await User.findById(req.user.id).select('+password');

    // Verify current password
    const isPasswordCorrect = await user.comparePassword(currentPassword);
    if (!isPasswordCorrect) {
      return errorResponse(res, 'Current password is incorrect', 401);
    }

    // Update password
    user.password = newPassword;
    await user.save();

    successResponse(res, null, 'Password changed successfully');
  } catch (error) {
    errorResponse(res, 'Error changing password', 500, error.message);
  }
};

/**
 * @desc    Get user's family members
 * @route   GET /api/v1/users/me/family-members
 * @access  Private
 */
exports.getFamilyMembers = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    successResponse(res, user.familyMembers, 'Family members fetched successfully');
  } catch (error) {
    errorResponse(res, 'Error fetching family members', 500, error.message);
  }
};

/**
 * @desc    Add a new family member
 * @route   POST /api/v1/users/me/family-members
 * @access  Private
 */
exports.addFamilyMember = async (req, res) => {
  try {
    const { name, age, relation, medicalConditions } = req.body;

    // Validate required fields
    if (!name || !age || !relation) {
      return errorResponse(res, 'Please provide name, age, and relation', 400);
    }

    // Validate age
    if (age < 0 || age > 150) {
      return errorResponse(res, 'Please provide a valid age', 400);
    }

    // Validate relation
    const validRelations = ['spouse', 'child', 'parent', 'sibling', 'grandparent', 'other'];
    if (!validRelations.includes(relation)) {
      return errorResponse(res, `Relation must be one of: ${validRelations.join(', ')}`, 400);
    }

    const familyMember = {
      name: name.trim(),
      age,
      relation,
      medicalConditions: medicalConditions || []
    };

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $push: { familyMembers: familyMember } },
      { new: true, runValidators: true }
    );

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    successResponse(res, user.familyMembers, 'Family member added successfully', 201);
  } catch (error) {
    errorResponse(res, 'Error adding family member', 500, error.message);
  }
};

/**
 * @desc    Update a family member
 * @route   PUT /api/v1/users/me/family-members/:id
 * @access  Private
 */
exports.updateFamilyMember = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, age, relation, medicalConditions } = req.body;

    // Find user
    const user = await User.findById(req.user.id);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Find family member
    const familyMember = user.familyMembers.id(id);

    if (!familyMember) {
      return errorResponse(res, 'Family member not found', 404);
    }

    // Validate and update fields
    if (name !== undefined) {
      if (name.trim().length === 0) {
        return errorResponse(res, 'Name cannot be empty', 400);
      }
      familyMember.name = name.trim();
    }

    if (age !== undefined) {
      if (age < 0 || age > 150) {
        return errorResponse(res, 'Please provide a valid age', 400);
      }
      familyMember.age = age;
    }

    if (relation !== undefined) {
      const validRelations = ['spouse', 'child', 'parent', 'sibling', 'grandparent', 'other'];
      if (!validRelations.includes(relation)) {
        return errorResponse(res, `Relation must be one of: ${validRelations.join(', ')}`, 400);
      }
      familyMember.relation = relation;
    }

    if (medicalConditions !== undefined) {
      familyMember.medicalConditions = medicalConditions;
    }

    await user.save();

    successResponse(res, user.familyMembers, 'Family member updated successfully');
  } catch (error) {
    errorResponse(res, 'Error updating family member', 500, error.message);
  }
};

/**
 * @desc    Remove a family member
 * @route   DELETE /api/v1/users/me/family-members/:id
 * @access  Private
 */
exports.removeFamilyMember = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findById(req.user.id);

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Check if family member exists
    const familyMember = user.familyMembers.id(id);
    if (!familyMember) {
      return errorResponse(res, 'Family member not found', 404);
    }

    // Remove family member
    familyMember.deleteOne();
    await user.save();

    successResponse(res, user.familyMembers, 'Family member removed successfully');
  } catch (error) {
    errorResponse(res, 'Error removing family member', 500, error.message);
  }
};

/**
 * @desc    Update user preferences
 * @route   PUT /api/v1/users/me/preferences
 * @access  Private
 */
exports.updatePreferences = async (req, res) => {
  try {
    const { preferredLanguage, notificationSettings } = req.body;

    const updateData = {};

    // Validate and update preferred language
    if (preferredLanguage) {
      const validLanguages = ['english', 'hindi', 'gujarati', 'marathi', 'tamil', 'telugu', 'kannada', 'bengali'];
      if (!validLanguages.includes(preferredLanguage)) {
        return errorResponse(res, `Preferred language must be one of: ${validLanguages.join(', ')}`, 400);
      }
      updateData.preferredLanguage = preferredLanguage;
    }

    // Update notification settings
    if (notificationSettings) {
      // Validate notification settings structure
      const validKeys = ['email', 'whatsapp', 'sms'];
      const providedKeys = Object.keys(notificationSettings);
      
      const invalidKeys = providedKeys.filter(key => !validKeys.includes(key));
      if (invalidKeys.length > 0) {
        return errorResponse(res, `Invalid notification setting keys: ${invalidKeys.join(', ')}`, 400);
      }

      // Validate values are booleans
      for (const [key, value] of Object.entries(notificationSettings)) {
        if (typeof value !== 'boolean') {
          return errorResponse(res, `Notification setting '${key}' must be a boolean`, 400);
        }
      }

      updateData.notificationSettings = notificationSettings;
    }

    if (Object.keys(updateData).length === 0) {
      return errorResponse(res, 'No preferences provided to update', 400);
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    successResponse(res, {
      preferredLanguage: user.preferredLanguage,
      notificationSettings: user.notificationSettings
    }, 'Preferences updated successfully');
  } catch (error) {
    errorResponse(res, 'Error updating preferences', 500, error.message);
  }
};

