
/**
 * User profile page.
 *
 * Allows regular users to update their display name and profile photo. The
 * shared public demo account is read-only so visitors cannot modify profile
 * information used by other recruiters or evaluators.
 */

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const DEMO_USER_EMAIL = (import.meta.env.VITE_DEMO_EMAIL || "").trim().toLowerCase();

/**
 * Displays and manages the authenticated user's profile.
 *
 * @returns {JSX.Element} User profile page.
 */
function Profile() {
  const { user, login } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [photoPreview, setPhotoPreview] = useState(
    user?.profilePhoto || ""
  );
  const [saving, setSaving] = useState(false);

  const isDemoUser =
    Boolean(user?.isDemo) ||
    (Boolean(DEMO_USER_EMAIL) &&
      user?.email?.trim().toLowerCase() === DEMO_USER_EMAIL);

  /**
   * Keeps the local form synchronized with authentication state.
   *
   * This is useful when the authenticated user data changes after login,
   * profile updates, or local-storage restoration.
   */
  useEffect(() => {
    setName(user?.name || "");
    setPhotoPreview(user?.profilePhoto || "");
  }, [user?.name, user?.profilePhoto]);

  /**
   * Reads a selected profile image and creates a local preview.
   *
   * Demo users cannot select a new image because their profile is read-only.
   *
   * @param {React.ChangeEvent<HTMLInputElement>} event File input event.
   */
  const handlePhotoChange = (event) => {
    if (isDemoUser) {
      toast.error("Profile editing is disabled for the demo account.");
      return;
    }

    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    const maxFileSize = 2 * 1024 * 1024;

    if (file.size > maxFileSize) {
      toast.error("Profile photo must be smaller than 2 MB.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onloadend = () => {
      setPhotoPreview(reader.result);
    };

    reader.onerror = () => {
      toast.error("Could not read the selected image.");
      event.target.value = "";
    };

    reader.readAsDataURL(file);
  };

  /**
   * Saves profile changes for non-demo users.
   *
   * Authentication context is updated only after the backend confirms that
   * the profile was saved successfully.
   *
   * @returns {Promise<void>}
   */
  const handleSave = async () => {
    if (isDemoUser) {
      toast.error("Profile editing is disabled for the demo account.");
      return;
    }

    const trimmedName = name.trim();

    if (!trimmedName) {
      toast.error("Please enter your full name.");
      return;
    }

    try {
      setSaving(true);

      const response = await api.put("/user/profile", {
        name: trimmedName,
        profilePhoto: photoPreview,
      });

      login({
        ...user,
        ...response.data,
        token: user.token,
      });

      toast.success("Profile updated successfully");
    } catch (error) {
      const message =
        error.response?.data?.message || "Could not update profile";

      /*
       * Restore the server-backed profile values when the update fails so the
       * page does not continue displaying unsaved local changes.
       */
      setName(user?.name || "");
      setPhotoPreview(user?.profilePhoto || "");

      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <section className="rounded-xl bg-white p-6 text-center shadow-sm dark:bg-gray-800">
        {isDemoUser && (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left dark:border-amber-900/60 dark:bg-amber-950/30">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              Demo profile is read-only
            </p>

            <p className="mt-1 text-xs leading-5 text-amber-700 dark:text-amber-400">
              Profile changes are disabled to keep the shared demo account
              consistent for every visitor.
            </p>
          </div>
        )}

        <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-2xl font-semibold text-indigo-500 dark:bg-indigo-900">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt={`${user?.name || "User"} profile`}
              className="h-full w-full object-cover"
            />
          ) : (
            name?.charAt(0)?.toUpperCase() || "?"
          )}
        </div>

        <label
          className={`text-xs font-medium ${
            isDemoUser
              ? "cursor-not-allowed text-gray-400"
              : "cursor-pointer text-indigo-600 hover:text-indigo-700"
          }`}
        >
          {isDemoUser ? "Photo editing disabled" : "Change photo"}

          <input
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            disabled={isDemoUser || saving}
            className="hidden"
          />
        </label>

        <div className="mt-5 text-left">
          <label
            htmlFor="profile-name"
            className="text-sm text-gray-600 dark:text-gray-300"
          >
            Full Name
          </label>

          <input
            id="profile-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={isDemoUser || saving}
            className="mt-1 mb-4 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:disabled:bg-gray-950 dark:disabled:text-gray-500"
          />

          <label
            htmlFor="profile-email"
            className="text-sm text-gray-600 dark:text-gray-300"
          >
            Email
          </label>

          <input
            id="profile-email"
            type="email"
            value={user?.email || ""}
            disabled
            className="mt-1 mb-6 w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400"
          />

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || isDemoUser}
            className="w-full rounded-lg bg-gradient-to-r from-indigo-500 to-blue-500 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDemoUser
              ? "Editing Disabled for Demo"
              : saving
                ? "Saving..."
                : "Save Changes"}
          </button>
        </div>
      </section>
    </main>
  );
}

export default Profile;