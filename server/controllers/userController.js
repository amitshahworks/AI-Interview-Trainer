/**
 * User profile controller.
 *
 * Handles reading and updating the authenticated user's profile. The public
 * demo account is protected from modification so shared demo access remains
 * stable for every visitor.
 */

const User = require("../models/User");
const { isDemoAccountEmail, isDemoRequest } = require("../utils/demoAccount");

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
 * The shared demo account cannot be modified because its credentials are
 * publicly available on the deployed application's login page.
 *
 * @param {import("express").Request} req Express request with profile data.
 * @param {import("express").Response} res Express response.
 * @returns {Promise<void>}
 */
const updateProfile = async (req, res) => {
  try {
    if (isDemoRequest(req)) {
      return res.status(403).json({
        message: "Profile and password modifications are disabled for the public demo account.",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (isDemoAccountEmail(user.email)) {
      return res.status(403).json({
        message: "Profile and password modifications are disabled for the public demo account.",
      });
    }

    const { name, profilePhoto } = req.body || {};

    if (typeof name === "string" && name.trim()) {
      user.name = name.trim().slice(0, 80);
    }

    if (typeof profilePhoto === "string" && profilePhoto.trim()) {
      user.profilePhoto = profilePhoto;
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
    console.error("Failed to update user profile:", error);

    return res.status(500).json({
      message: "Could not update profile",
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
};