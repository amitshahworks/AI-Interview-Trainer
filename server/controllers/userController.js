/**
 * User profile controller.
 *
 * Handles reading and updating the authenticated user's profile. The public
 * demo account is protected from modification so shared demo access remains
 * stable for every visitor.
 */

const User = require("../models/User");
const { isDemoAccountEmail, isDemoRequest } = require("../utils/demoAccount");
const { validateName, validateProfilePhoto } = require("../utils/validation");

/**
 * Returns the authenticated user's profile.
 *
 * @param {import("express").Request} req Express request with authenticated user.
 * @param {import("express").Response} res Express response.
 * @returns {Promise<void>}
 */
const getProfile = async (req, res) => {
  res.status(200).json({
    _id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    profilePhoto: req.user.profilePhoto || "",
    isDemo: isDemoRequest(req),
  });
};

/**
 * Updates the authenticated user's name and profile photo.
 *
 * @param {import("express").Request} req Express request with profile data.
 * @param {import("express").Response} res Express response.
 * @returns {Promise<void>}
 */
const updateProfile = async (req, res) => {
  try {
    if (isDemoRequest(req)) {
      return res.status(403).json({
        success: false,
        message: "Profile and password modifications are disabled for the public demo account.",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (isDemoAccountEmail(user.email)) {
      return res.status(403).json({
        success: false,
        message: "Profile and password modifications are disabled for the public demo account.",
      });
    }

    const { name, profilePhoto } = req.body || {};

    if (name !== undefined) {
      const nameCheck = validateName(name);
      if (!nameCheck.valid) {
        return res.status(400).json({ success: false, message: nameCheck.message });
      }
      user.name = nameCheck.value;
    }

    if (profilePhoto !== undefined) {
      const photoCheck = validateProfilePhoto(profilePhoto);
      if (!photoCheck.valid) {
        return res.status(400).json({ success: false, message: photoCheck.message });
      }
      user.profilePhoto = photoCheck.value;
    }

    const updatedUser = await user.save();

    return res.status(200).json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      profilePhoto: updatedUser.profilePhoto,
      isDemo: false,
    });
  } catch (error) {
    console.error("Failed to update user profile:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not update profile",
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
};
