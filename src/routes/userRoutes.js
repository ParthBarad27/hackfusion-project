const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  changePassword,
  getFamilyMembers,
  addFamilyMember,
  updateFamilyMember,
  removeFamilyMember,
  updatePreferences
} = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

/**
 * @route   GET /api/v1/users/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', getProfile);

/**
 * @route   PUT /api/v1/users/me
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/me', updateProfile);

/**
 * @route   PUT /api/v1/users/me/password
 * @desc    Change user password
 * @access  Private
 */
router.put('/me/password', changePassword);

/**
 * @route   GET /api/v1/users/me/family-members
 * @desc    Get user's family members
 * @access  Private
 */
router.get('/me/family-members', getFamilyMembers);

/**
 * @route   POST /api/v1/users/me/family-members
 * @desc    Add a new family member
 * @access  Private
 */
router.post('/me/family-members', addFamilyMember);

/**
 * @route   PUT /api/v1/users/me/family-members/:id
 * @desc    Update a family member
 * @access  Private
 */
router.put('/me/family-members/:id', updateFamilyMember);

/**
 * @route   DELETE /api/v1/users/me/family-members/:id
 * @desc    Remove a family member
 * @access  Private
 */
router.delete('/me/family-members/:id', removeFamilyMember);

/**
 * @route   PUT /api/v1/users/me/preferences
 * @desc    Update user preferences
 * @access  Private
 */
router.put('/me/preferences', updatePreferences);

/**
 * @route   GET /api/v1/users/me/preferences
 * @desc    Get user preferences
 * @access  Private
 */
router.get('/me/preferences', getProfile);

module.exports = router;
