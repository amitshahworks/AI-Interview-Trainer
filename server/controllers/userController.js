// controllers/userController.js
// Handles reading and updating the logged-in user's profile.

const User = require("../models/User");

// GET /api/user/profile
const getProfile = async (req, res) => {
  // req.user is already attached by our auth middleware
  res.status(200).json(req.user);
};

// PUT /api/user/profile
const updateProfile = async (req, res) => {
  try {
    const { name, profilePhoto } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (name) user.name = name;
    // profilePhoto comes in as a base64 data URL from the frontend
    // (we keep this simple instead of setting up file storage)
    if (profilePhoto) user.profilePhoto = profilePhoto;

    const updatedUser = await user.save();

    res.status(200).json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      profilePhoto: updatedUser.profilePhoto,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not update profile" });
  }
};

module.exports = { getProfile, updateProfile };
