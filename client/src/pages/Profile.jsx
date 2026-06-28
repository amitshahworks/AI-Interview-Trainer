// pages/Profile.jsx
// Lets the user update their name and upload a profile photo.
// The photo is converted to a base64 string and stored directly on
// the user document - no file storage setup needed for this project.

import { useState } from "react";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function Profile() {
  const { user, login } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [photoPreview, setPhotoPreview] = useState(user?.profilePhoto || "");
  const [saving, setSaving] = useState(false);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // FileReader converts the image into a base64 data URL we can store/send
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await api.put("/user/profile", { name, profilePhoto: photoPreview });
      // update the context/localStorage with the new info, keep the existing token
      login({ ...user, ...res.data, token: user.token });
      toast.success("Profile updated");
    } catch (error) {
      toast.error("Could not update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 text-center">
        <div className="w-20 h-20 rounded-full bg-indigo-100 dark:bg-indigo-900 mx-auto mb-3 overflow-hidden flex items-center justify-center text-indigo-500 text-2xl font-semibold">
          {photoPreview ? (
            <img src={photoPreview} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            name?.charAt(0)?.toUpperCase() || "?"
          )}
        </div>

        <label className="text-xs text-indigo-600 cursor-pointer">
          Change photo
          <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
        </label>

        <div className="mt-5 text-left">
          <label className="text-sm text-gray-600 dark:text-gray-300">Full Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 rounded-lg px-3 py-2 mt-1 mb-4 text-sm"
          />

          <label className="text-sm text-gray-600 dark:text-gray-300">Email</label>
          <input
            type="email"
            value={user?.email || ""}
            disabled
            className="w-full border border-gray-200 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400 rounded-lg px-3 py-2 mt-1 mb-6 text-sm cursor-not-allowed"
          />

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-gradient-to-r from-indigo-500 to-blue-500 text-white rounded-lg py-2 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Profile;
