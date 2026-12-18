import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { lazy, Suspense, useEffect, useState } from "react";

import {
  FaChevronDown,
  FaUserCircle,
  FaTachometerAlt,
  FaSignOutAlt,
  FaMoon,
  FaSun,
} from "react-icons/fa";

import { useTranslation } from "react-i18next";

import { getMyProfile } from "../../api/profileApi";
import { useTheme } from "../../context/ThemeContext";
import { getUserSelectedProfileImage } from "../../types/profile";
import logo from "../../images/logo.png";

const Profile = lazy(() => import("../../pages/Profile"));

interface User {
  id?: string | number;
  full_name?: string;
  name?: string;
  username?: string;
  email?: string;
  role?: string;
  profile_image?: string | null;
}

const Navbar = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { darkMode, setDarkMode } = useTheme();

  // =========================================================
  // STATE
  // =========================================================

  const [user, setUser] = useState<User | null>(null);

  const [openProfileModal, setOpenProfileModal] =
    useState(false);

  const [openProfile, setOpenProfile] =
    useState(false);

  const [loadingUser, setLoadingUser] =
    useState(true);

  // =========================================================
  // LOAD REAL LOGGED-IN USER
  // =========================================================

  useEffect(() => {
    let mounted = true;

    const loadUser = async () => {
      const token =
        localStorage.getItem("token");

      const storedUser =
        localStorage.getItem("user");

      // -----------------------------------------
      // NOT LOGGED IN
      // -----------------------------------------

      if (!token) {
        if (mounted) {
          setUser(null);
          setLoadingUser(false);
        }

        return;
      }

      // -----------------------------------------
      // TEMPORARY INITIAL USER
      // -----------------------------------------
      // This is only used while API loads.
      // Actual profile comes from backend.
      // -----------------------------------------

      if (storedUser) {
        try {
          const parsedUser =
            JSON.parse(storedUser);

          if (mounted) {
            setUser(parsedUser);
          }
        } catch {
          localStorage.removeItem("user");
        }
      }

      // -----------------------------------------
      // FETCH REAL PROFILE
      // -----------------------------------------

      try {
        const response =
          await getMyProfile();

        const profile =
          response?.data?.data ||
          response?.data;

        if (!mounted) {
          return;
        }

        if (profile) {
          setUser(profile);

          // Keep localStorage synchronized
          localStorage.setItem(
            "user",
            JSON.stringify(profile)
          );
        }
      } catch (error) {
        console.error(
          "Failed to load profile:",
          error
        );

        /*
         * Don't immediately remove token here.
         * ProtectedRoute/API interceptor should
         * handle expired authentication.
         */
      } finally {
        if (mounted) {
          setLoadingUser(false);
        }
      }
    };

    loadUser();

    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  // =========================================================
  // CLOSE DROPDOWN WHEN ROUTE CHANGES
  // =========================================================

  useEffect(() => {
    setOpenProfile(false);
  }, [location.pathname]);

  // =========================================================
  // HOME SECTION NAVIGATION
  // =========================================================

  const goToSection = (
    section: string
  ) => {
    if (location.pathname === "/") {
      const element =
        document.getElementById(section);

      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }

      return;
    }

    navigate(`/#${section}`);
  };

  // =========================================================
  // USER ROLE
  // =========================================================

  const userRole =
    user?.role?.toLowerCase() || "";

  const isAdmin =
    userRole === "admin";

  // =========================================================
  // DISPLAY NAME
  // =========================================================

  const displayName =
    user?.full_name ||
    user?.name ||
    user?.username ||
    "User";
  const profileImage = getUserSelectedProfileImage(user?.profile_image);

  // =========================================================
  // INITIALS
  // =========================================================

  const getInitials = () => {
    if (!displayName) {
      return "U";
    }

    return displayName
      .split(" ")
      .filter(Boolean)
      .map(
        (word) => word[0]
      )
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // =========================================================
  // DASHBOARD
  // =========================================================

  const goToDashboard = () => {
    setOpenProfile(false);

    if (isAdmin) {
      navigate("/admin/dashboard");
    } else {
      navigate("/dashboard");
    }
  };

  // =========================================================
  // PROFILE
  // =========================================================

  // =========================================================
  // LOGOUT
  // =========================================================

  const handleLogout = async () => {
    setOpenProfile(false);

    const Swal = (await import("sweetalert2")).default;
    const result =
      await Swal.fire({
        icon: "question",
        title: "Logout?",
        text: "Are you sure you want to logout?",
        background: "#161122",
        color: "#ffffff",

        showCancelButton: true,

        confirmButtonText:
          "Yes, Logout",

        cancelButtonText:
          "Cancel",

        confirmButtonColor:
          "#dc2626",

        cancelButtonColor:
          "#374151",

        reverseButtons: true,
      });

    if (!result.isConfirmed) {
      return;
    }

    // -----------------------------------------
    // CLEAR AUTH
    // -----------------------------------------

    localStorage.removeItem("user");
    localStorage.removeItem("token");
    localStorage.removeItem("access_token");

    // -----------------------------------------
    // UPDATE UI IMMEDIATELY
    // -----------------------------------------

    setUser(null);

    await Swal.fire({
      icon: "success",
      title: "Logged Out!",
      text: "You have been logged out successfully.",
      background: "#161122",
      color: "#ffffff",

      timer: 1400,
      showConfirmButton: false,
    });

    navigate("/");
  };

  // =========================================================
  // CLOSE DROPDOWN OUTSIDE
  // =========================================================

  useEffect(() => {
    const handleClickOutside = (
      event: MouseEvent
    ) => {
      const target =
        event.target as HTMLElement;

      if (
        !target.closest(
          "[data-profile-menu]"
        )
      ) {
        setOpenProfile(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  // =========================================================
  // UI
  // =========================================================

  return (
    <>
      <header
        className="
        fixed
        left-0
        right-0
        top-0
        z-50
        home-navbar
        border-b
        border-white/10
        bg-[#090817]/90
        backdrop-blur-xl
      "
      >
        <div
          className="
          mx-auto
          flex
          h-20
          max-w-full
          items-center
          justify-between
          px-4
          sm:px-6
          lg:px-8
        "
        >

          {/* =====================================================
            LOGO
        ====================================================== */}

          <Link
            to="/"
            className="
            flex
            items-center
            gap-2
            text-2xl
            font-bold
            text-white
            transition
            hover:text-indigo-200
          "
          >
            <img
              src={logo}
              alt=""
              aria-hidden="true"
              width={40}
              height={40}
              className="h-14 w-14 object-contain"
            />

            <span>LearnyFy</span>
          </Link>

          {/* =====================================================
            MENU
        ====================================================== */}

          <nav
            className="
            hidden
            items-center
            gap-8
            md:flex
          "
          >

            <Link
              to="/"
              className="
              font-medium
              text-gray-200
              transition
              hover:text-white
            "
            >
              {t("home.home")}
            </Link>

            <button
              type="button"
              onClick={() =>
                goToSection("categories")
              }
              className="
              font-medium
              text-gray-200
              transition
              hover:text-white
            "
            >
              {t("home.categories")}
            </button>

            <Link
              to="/courses"
              className="
              font-medium
              text-gray-200
              transition
              hover:text-white
            "
            >
              {t("home.courses")}
            </Link>

            <button
              type="button"
              onClick={() =>
                goToSection("about")
              }
              className="
              font-medium
              text-gray-200
              transition
              hover:text-white
            "
            >
              {t("home.about")}
            </button>

            <button
              type="button"
              onClick={() => navigate("/contact")}
              className="
              font-medium
              text-gray-200
              transition
              hover:text-white
            "
            >
              {t("home.contact")}
            </button>

          </nav>

          {/* =====================================================
            RIGHT SIDE
        ====================================================== */}

          <div className="flex items-center">

            {/* ===================================================
              LOADING USER
          ==================================================== */}

            {loadingUser ? (
              <div
                className="
                h-10
                w-28
                animate-pulse
                rounded-xl
                bg-white/10
              "
              />
            ) : !user ? (

              /* =================================================
                 LOGGED OUT
              ================================================== */

              <div className="flex items-center gap-3">

                <button
                  type="button"
                  title={
                    darkMode
                      ? "Switch to light mode"
                      : "Switch to dark mode"
                  }
                  aria-label={
                    darkMode
                      ? "Switch to light mode"
                      : "Switch to dark mode"
                  }
                  aria-pressed={darkMode}
                  onClick={() => setDarkMode(!darkMode)}
                  className="
                  flex
                  h-10
                  w-10
                  items-center
                  justify-center
                  rounded-xl
                  border
                  border-indigo-600
                  text-indigo-400
                  transition
                  hover:text-white
                "
                >
                  {darkMode ? (
                    <FaSun aria-hidden="true" />
                  ) : (
                    <FaMoon aria-hidden="true" />
                  )}
                </button>

                <Link
                  title="Login"
                  to="/login"
                  className="
                  rounded-xl
                  border
                  border-indigo-600
                  bg-indigo-600
                  hover:bg-indigo-500
                  px-5
                  py-2
                  font-semibold
                  text-white
                  transition
                  hover:text-white
                "
                >
                  {t("home.login")}
                </Link>

                <Link
                title="Sign Up"
                  to="/signup"
                  className="
                  hidden
                  rounded-xl
                  bg-indigo-600
                  px-5
                  py-2
                  font-semibold
                  text-white
                  shadow-lg
                  transition
                  hover:bg-indigo-500
                  sm:block
                "
                >
                  {t("home.signup")}
                </Link>

              </div>

            ) : (

              /* =================================================
                 LOGGED IN
              ================================================== */

              <div
                className="relative"
                data-profile-menu
              >

                {/* PROFILE BUTTON */}

                <button
                  type="button"
                  onClick={() =>
                    setOpenProfile(
                      (prev) => !prev
                    )
                  }
                  className="
                  flex
                  items-center
                  gap-3
                  rounded-xl
                  border
                  border-white/10
                  bg-white/[0.04]
                  px-2
                  py-1.5
                  transition
                  hover:border-indigo-500/40
                  hover:bg-white/[0.08]
                "
                >

                  {/* AVATAR */}

                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt={displayName}
                      className="
                      h-10
                      w-10
                      rounded-full
                      object-cover
                    "
                    />
                  ) : (
                    <div
                      className="
                      flex
                      h-10
                      w-10
                      items-center
                      justify-center
                      rounded-full
                      bg-blue-600
                      text-sm
                      font-bold
                      text-white
                      shadow-lg
                    "
                    >
                      {getInitials()}
                    </div>
                  )}

                  {/* USER INFO */}

                  <div
                    className="
                    hidden
                    text-left
                    sm:block
                  "
                  >
                    <p
                      className="
                      max-w-[130px]
                      truncate
                      text-sm
                      font-semibold
                      text-gray-900 dark:text-white
                    "
                    >
                      {displayName}
                    </p>

                    <p
                      className="
                      text-[11px]
                      capitalize
                      text-gray-400
                    "
                    >
                      {userRole}
                    </p>
                  </div>

                  <FaChevronDown
                    className={`
                    mr-1
                    text-xs
                    text-gray-400
                    transition-transform
                    duration-200
                    ${openProfile
                        ? "rotate-180"
                        : ""
                      }
                  `}
                  />

                </button>

                {/* =================================================
                  DROPDOWN
              ================================================== */}

                {openProfile && (
                  <div
                    className="
                    absolute
                    right-0
                    top-14
                    w-72
                    overflow-hidden
                    rounded-2xl
                    border
                    border-white/10
                    bg-[#151326]
                    shadow-2xl
                  "
                  >

                    {/* USER HEADER */}

                    <div
                      className="
                      border-b
                      border-white/10
                      bg-white/[0.02]
                      px-4
                      py-4
                    "
                    >
                      <div className="flex items-center gap-3">

                        {profileImage ? (
                          <img
                            src={profileImage}
                            alt={
                              displayName
                            }
                            className="
                            h-12
                            w-12
                            rounded-full
                            object-cover
                          "
                          />
                        ) : (
                          <div
                            className="
                            flex
                            h-12
                            w-12
                            items-center
                            justify-center
                            rounded-full
                            bg-blue-600
                            font-bold
                            text-white
                          "
                          >
                            {getInitials()}
                          </div>
                        )}

                        <div className="min-w-0">

                          <p
                            className="
                            truncate
                            text-sm
                            font-semibold
                            text-gray-900 dark:text-white
                          "
                          >
                            {displayName}
                          </p>

                          <p
                            className="
                            truncate
                            text-xs
                            text-gray-500
                          "
                          >
                            {user.email}
                          </p>

                          <span
                            className="
                            mt-1
                            inline-block
                            rounded-full
                            bg-indigo-500/10
                            px-2
                            py-0.5
                            text-[10px]
                            font-medium
                            capitalize
                            text-indigo-400
                          "
                          >
                            {userRole}
                          </span>

                        </div>

                      </div>
                    </div>

                    {/* MENU */}

                    <div className="p-2">

                      {/* DASHBOARD */}

                      <button
                        type="button"
                        onClick={
                          goToDashboard
                        }
                        className="
                        flex
                        w-full
                        items-center
                        gap-3
                        rounded-xl
                        px-3
                        py-3
                        text-left
                        text-sm
                        text-gray-300
                        transition
                        hover:bg-indigo-500/10
                        hover:text-white
                      "
                      >
                        <FaTachometerAlt
                          className="text-indigo-400"
                        />

                        <div>
                          <p className="font-medium">
                            {isAdmin
                              ? "Admin Dashboard"
                              : "My Dashboard"}
                          </p>

                          <p className="text-[11px] text-gray-500">
                            {isAdmin
                              ? "Manage LearnyFy"
                              : "Track your learning"}
                          </p>
                        </div>
                      </button>

                      {/* PROFILE */}

                      {/* <button
                      type="button"
                      onClick={
                        goToProfile
                      }
                      className="
                        flex
                        w-full
                        items-center
                        gap-3
                        rounded-xl
                        px-3
                        py-3
                        text-left
                        text-sm
                        text-gray-300
                        transition
                        hover:bg-indigo-500/10
                        hover:text-white
                      "
                    >
                      <FaUserCircle
                        className="text-indigo-400"
                      />

                      <div>
                        <p className="font-medium">
                          My Profile
                        </p>

                        <p className="text-[11px] text-gray-500">
                          View and edit your profile
                        </p>
                      </div>
                    </button> */}

                      <button
                        type="button"
                        onClick={() => {
                          setOpenProfile(false);
                          setOpenProfileModal(true);
                        }}
                        className="
                        flex
                        w-full
                        items-center
                        gap-3
                        rounded-xl
                        px-3
                        py-3
                        text-left
                        text-sm
                        text-gray-300
                        transition
                        hover:bg-indigo-500/10
                        hover:text-white
                      "
                      >
                        <FaUserCircle className="text-indigo-400" />
                        <div>
                          <p className="font-medium">
                            My Profile
                          </p>

                          <p className="text-[11px] text-gray-500">
                            View and edit your profile
                          </p>
                        </div>
                      </button>
                      <div
                        className="
                        my-2
                        border-t
                        border-white/10
                      "
                      />

                      {/* LOGOUT */}

                      <button
                        type="button"
                        onClick={
                          handleLogout
                        }
                        className="
                        flex
                        w-full
                        items-center
                        gap-3
                        rounded-xl
                        px-3
                        py-3
                        text-left
                        text-sm
                        text-red-400
                        transition
                        hover:bg-red-500/10
                        hover:text-red-300
                      "
                      >
                        <FaSignOutAlt />

                        <span>
                          Logout
                        </span>
                      </button>

                    </div>
                  </div>
                )}

              </div>
            )}

          </div>
        </div>
      </header>
      {openProfileModal && (
        <Suspense fallback={null}>
          <Profile onClose={() => setOpenProfileModal(false)} />
        </Suspense>
      )}
    </>
  );

};


export default Navbar;