import {
  FaUser,
  FaEnvelope,
  FaIdBadge,
  FaEdit,
  FaSave,
  FaTimes,
  FaUpload,
} from "react-icons/fa";

import { ChangeEvent, useRef, useState } from "react";
import Swal from "sweetalert2";

import { updateMyProfile } from "../../api/profileApi";
import { isValidFullName, normalizeFullName } from "../../utils/fullName";
import {
  getUserSelectedProfileImage,
  type ProfileUser,
} from "../../types/profile";

const MAX_AVATAR_FILE_SIZE = 1024 * 1024;

const createPresetAvatar = (
  background: string,
  skin: string,
  hair: string,
  shirt: string,
  hairStyle: "short" | "long" | "curly"
) => {
  const backHair =
    hairStyle === "long"
      ? `<path d="M37 55c-4-25 8-40 27-40 20 0 30 16 26 42l-2 39c-5 8-16 7-18-2l-1-33c-3-7-7-11-13-13-6 2-11 6-14 13l-1 33c-3 9-14 10-19 2l-2-39z" fill="${hair}"/>`
      : hairStyle === "curly"
        ? `<path d="M37 56c-3-25 8-41 27-41 19 0 30 16 27 41l-2 37c-5 8-16 7-18-2l-1-33c-3-7-7-11-13-13-6 2-11 6-14 13l-1 33c-3 9-14 10-19 2z" fill="${hair}"/><circle cx="43" cy="31" r="10" fill="${hair}"/><circle cx="57" cy="21" r="10" fill="${hair}"/><circle cx="73" cy="20" r="10" fill="${hair}"/><circle cx="86" cy="31" r="10" fill="${hair}"/>`
        : `<path d="M39 54c-3-24 9-39 26-39 19 0 28 15 25 39-6-10-14-14-25-14-9 0-17 5-26 14" fill="${hair}"/>`;
  const frontHair =
    hairStyle === "short"
      ? ""
      : `<path d="M39 49c2-20 12-31 25-31 13 0 23 10 26 28-8-7-15-10-24-9-10 0-18 5-27 12" fill="${hair}"/>`;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="64" fill="${background}"/>
      <path d="M18 128c3-29 20-45 46-45s43 16 46 45" fill="${shirt}"/>
      ${backHair}
      <circle cx="64" cy="52" r="25" fill="${skin}"/>
      ${frontHair}
      <circle cx="55" cy="54" r="2" fill="#253047"/>
      <circle cx="73" cy="54" r="2" fill="#253047"/>
      <path d="M57 67c4 4 10 4 14 0" fill="none" stroke="#9b4d51" stroke-linecap="round" stroke-width="2.5"/>
    </svg>
  `;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

const PRESET_AVATARS = [
  {
    name: "Asha",
    image: createPresetAvatar("#dbeafe", "#f0c4a4", "#30231f", "#2563eb", "long"),
  },
  {
    name: "Maya",
    image: createPresetAvatar("#fce7f3", "#dca985", "#352238", "#db2777", "curly"),
  },
  {
    name: "Nia",
    image: createPresetAvatar("#ede9fe", "#8d5b42", "#1f1720", "#7c3aed", "long"),
  },
  {
    name: "Sara",
    image: createPresetAvatar("#cffafe", "#f1c7a8", "#764a2c", "#0891b2", "long"),
  },
  {
    name: "Arjun",
    image: createPresetAvatar("#bfdbfe", "#c98762", "#33241f", "#2563eb", "short"),
  },
];

interface Props {
  user: ProfileUser;
  initials: string;
  onProfileUpdated?: (user: ProfileUser) => void;
}

const ProfileInfo = ({ user, initials, onProfileUpdated }: Props) => {
  const [editing, setEditing] = useState(false);
  const [profileImage, setProfileImage] = useState<string | null>(
    getUserSelectedProfileImage(user.profile_image)
  );
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(
    user.full_name || ""
  );

  const [email, setEmail] = useState(
    user.email || ""
  );

  const [loading, setLoading] = useState(false);

  const handleAvatarFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const supportedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ];

    if (!supportedTypes.includes(file.type)) {
      void Swal.fire({
        icon: "warning",
        title: "Unsupported image",
        text: "Choose a JPG, PNG, WebP, or GIF image.",
      });
      return;
    }

    if (file.size > MAX_AVATAR_FILE_SIZE) {
      void Swal.fire({
        icon: "warning",
        title: "Image is too large",
        text: "Choose an image smaller than 1 MB.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProfileImage(reader.result);
      }
    };
    reader.onerror = () => {
      void Swal.fire({
        icon: "error",
        title: "Image could not be loaded",
        text: "Please choose another image and try again.",
      });
    };
    reader.readAsDataURL(file);
  };

  const handleUpdate = async () => {
    const normalizedFullName = normalizeFullName(fullName);
    if (!normalizedFullName) {
      Swal.fire({
        icon: "warning",
        title: "Full Name Required",
        text: "Please enter your full name.",
      });

      return;
    }

    if (!isValidFullName(normalizedFullName)) {
      Swal.fire({
        icon: "warning",
        title: "Invalid Full Name",
        text: "Use 3 to 50 letters, spaces, apostrophes, or hyphens.",
      });

      return;
    }

    if (!email.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Email Required",
        text: "Please enter your email.",
      });

      return;
    }

    try {
      setLoading(true);

      const response = await updateMyProfile({
        full_name: normalizedFullName,
        email: email.trim(),
        profile_image: profileImage,
      });

      const updatedUser = {
        ...user,
        ...response.data,
      };

      localStorage.setItem(
        "user",
        JSON.stringify(updatedUser)
      );
      onProfileUpdated?.(updatedUser);
      setFullName(updatedUser.full_name || normalizedFullName);
      setEmail(updatedUser.email || email.trim());
      setProfileImage(getUserSelectedProfileImage(updatedUser.profile_image));

      Swal.fire({
        icon: "success",
        title: "Profile Updated",
        text: "Your profile has been updated successfully.",
        timer: 1500,
        showConfirmButton: false,
      });

      setEditing(false);

    } catch (error: unknown) {
      console.error(error);

      const errorMessage =
        typeof error === "object" && error !== null && "response" in error
          ? error.response
          : null;
      const responseData =
        typeof errorMessage === "object" && errorMessage !== null && "data" in errorMessage
          ? errorMessage.data
          : null;
      const apiMessage =
        typeof responseData === "object" && responseData !== null
          ? "message" in responseData && typeof responseData.message === "string"
            ? responseData.message
            : "detail" in responseData && typeof responseData.detail === "string"
              ? responseData.detail
              : undefined
          : undefined;

      Swal.fire({
        icon: "error",
        title: "Update Failed",
        text: apiMessage || (error instanceof Error ? error.message : "Unable to update profile."),
      });

    } finally {
      setLoading(false);
    }
  };

  const cancelEdit = () => {
    setFullName(user.full_name || "");
    setEmail(user.email || "");
    setProfileImage(getUserSelectedProfileImage(user.profile_image));
    setEditing(false);
  };

  return (
    <div className="space-y-5">

      {/* Profile Header */}

      <div className="text-center">

        <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-blue-600 text-3xl font-bold text-white shadow-xl">
          {profileImage ? (
            <img
              src={profileImage}
              alt={user.full_name ? `${user.full_name} profile photo` : "Profile photo"}
              className="h-full w-full object-cover"
            />
          ) : (
            initials
          )}
        </div>

        <h2 className="mt-4 text-2xl font-bold text-white">
          {user.full_name || "User"}
        </h2>

        <p className="mt-1 capitalize text-gray-400">
          {user.role || "Student"}
        </p>

      </div>

      {editing && (
        <div className="rounded-xl border border-white/10 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-white">
                Profile photo
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Upload your own or choose an avatar.
              </p>
            </div>

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:text-gray-200 dark:hover:bg-white/5"
            >
              <FaUpload aria-hidden="true" />
              Upload
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleAvatarFile}
              className="sr-only"
              aria-label="Upload a profile photo"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Use initials"
              aria-label={`Use initials ${initials} as the profile avatar`}
              aria-pressed={!profileImage}
              onClick={() => setProfileImage(null)}
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 bg-blue-600 text-sm font-bold text-white transition ${
                !profileImage
                  ? "border-blue-700 ring-2 ring-blue-200"
                  : "border-transparent hover:border-slate-300"
              }`}
            >
              {initials}
            </button>

            {PRESET_AVATARS.map((avatar) => (
              <button
                key={avatar.name}
                type="button"
                title={`${avatar.name} avatar`}
                aria-label={`Choose ${avatar.name} avatar`}
                aria-pressed={profileImage === avatar.image}
                onClick={() => setProfileImage(avatar.image)}
                className={`h-11 w-11 overflow-hidden rounded-full border-2 transition ${
                  profileImage === avatar.image
                    ? "border-purple-600 ring-2 ring-purple-200"
                    : "border-transparent hover:border-slate-300"
                }`}
              >
                <img
                  src={avatar.image}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </button>
            ))}

          </div>
        </div>
      )}

      {/* Full Name */}

      <div className="rounded-xl border border-white/10 text-white p-4">

        <div className="flex items-center gap-3">

          <FaUser className="text-purple-400" />

          <div className="min-w-0 flex-1">

            <p className="text-xs text-gray-500">
              Full Name
            </p>

            {editing ? (
              <input
                value={fullName}
                onChange={(e) =>
                  setFullName(e.target.value)
                }
                maxLength={50}
                autoComplete="name"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111021] px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
              />
            ) : (
              <p className="text-sm text-white">
                {user.full_name || "Not available"}
              </p>
            )}

          </div>

        </div>

      </div>

      {/* Email */}

      <div className="rounded-xl border border-white/10 text-white p-4">

        <div className="flex items-center gap-3">

          <FaEnvelope className="text-blue-400" />

          <div className="min-w-0 flex-1">

            <p className="text-xs text-gray-500">
              Email
            </p>

            {editing ? (
              <input
                type="email"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#111021] px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
              />
            ) : (
              <p className="break-all text-sm text-white">
                {user.email || "Not available"}
              </p>
            )}

          </div>

        </div>

      </div>

      {/* Account Type */}

      <div className="rounded-xl border border-white/10 text-white p-4">

        <div className="flex items-center gap-3">

          <FaIdBadge className="text-green-400" />

          <div>

            <p className="text-xs text-gray-500">
              Account Type
            </p>

            <p className="text-sm capitalize text-white">
              {user.role || "Student"}
            </p>

          </div>

        </div>

      </div>

      {/* Buttons */}

      {!editing ? (
        <button
          onClick={() => setEditing(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 py-3 font-semibold text-white transition hover:scale-[1.01]"
        >
          <FaEdit />
          Edit Profile
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-3">

          <button
            onClick={cancelEdit}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-[#29263d] dark:text-gray-200 dark:hover:bg-[#343047]"
          >
            <FaTimes />
            Cancel
          </button>

          <button
            onClick={handleUpdate}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 py-3 font-semibold text-white transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FaSave />
            {loading ? "Saving..." : "Save Changes"}
          </button>

        </div>
      )}

    </div>
  );
};

export default ProfileInfo;