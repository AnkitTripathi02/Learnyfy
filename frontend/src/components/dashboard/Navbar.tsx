import {
  FaBell,
  FaBars,
  FaCheck,
  FaCheckDouble,
  FaTimes,
} from "react-icons/fa";
import Swal from "sweetalert2";

import { useLocation } from "react-router-dom";
import {
  useState,
  Dispatch,
  SetStateAction,
  useEffect,
} from "react";

import ProfileDrawer from "../profile/ProfileDrawer";
import {
  deleteNotification as deleteNotificationRequest,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../api/notificationApi";
import { useTranslation } from "react-i18next";
import {
  getUserSelectedProfileImage,
  type ProfileUser,
} from "../../types/profile";

interface NavbarProps {
  collapsed: boolean;
  setCollapsed: Dispatch<SetStateAction<boolean>>;
}

interface Notification {
  id: number;
  title: string;
  message: string;
  time: string;
  created_at: string | null;
  type: "success" | "info" | "warning";
  read: boolean;
}

const formatNotificationTime = (date: string | null) => {
  if (!date) return "Just now";

  const elapsed = Math.max(0, Date.now() - new Date(date).getTime());
  const minutes = Math.floor(elapsed / 60_000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const Navbar = ({
  collapsed,
  setCollapsed,
}: NavbarProps) => {
  const { t } = useTranslation();
  const location = useLocation();

  const [user, setUser] = useState<ProfileUser>(() =>
    JSON.parse(localStorage.getItem("user") || "{}")
  );


  const [openProfile, setOpenProfile] =
    useState(false);

  const [openNotifications, setOpenNotifications] =
    useState(false);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadNotifications = async () => {
      try {
        const response = await getNotifications();
        const rows = response?.data ?? response;

        if (active && Array.isArray(rows)) {
          setNotifications(
            rows.map((notification) => ({
              ...notification,
              time: formatNotificationTime(notification.created_at),
            }))
          );
        }
      } catch {
        if (active) setNotifications([]);
      } finally {
        if (active) setNotificationsLoading(false);
      }
    };

    void loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 30_000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  /* ==========================================
     PAGE TITLE
  ========================================== */

  const getPageTitle = () => {
    if (location.pathname.startsWith("/dashboard/certificate/")) {
      return t("navigation.certificates");
    }

    switch (location.pathname) {
      case "/dashboard":
        return t("navigation.dashboard");

      case "/admin/dashboard":
        return t("navigation.adminDashboard");

      case "/admin/courses":
        return t("navigation.courseManagement");

      case "/admin/students":
        return t("navigation.students");

      case "/admin/payments":
        return t("navigation.payments");

      case "/admin/discussions":
        return "Lesson discussions";

      case "/admin/access":
        return "Course access";

      case "/admin/refunds":
        return "Refund requests";

      case "/admin/analytics":
        return t("navigation.analytics");

      case "/admin/reports":
        return t("navigation.reports");

      case "/dashboard/my-courses":
        return t("navigation.myCourses");

      case "/dashboard/payments":
        return "Payments & refunds";

      case "/dashboard/progress":
        return t("navigation.progress");

      case "/dashboard/certificates":
        return t("navigation.certificates");

      case "/profile":
        return t("navigation.profile");

      case "/settings":
        return t("navigation.settings");

      case "/quiz":
        return "Quiz";

      case "/practice":
        return "Practice";

      case "/achievements":
        return "Achievements";

      default:
        return "LearnyFy";
    }
  };

  /* ==========================================
     INITIALS
  ========================================== */

  const initials =
    user.full_name
      ?.split(" ")
      .map((word: string) => word[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";
  const profileImage = getUserSelectedProfileImage(user.profile_image);

  /* ==========================================
     UNREAD COUNT
  ========================================== */

  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  /* ==========================================
     MARK SINGLE NOTIFICATION READ
  ========================================== */

  const markAsRead = (id: number) => {
    setNotifications((prev) =>
      prev.map((notification) =>
        notification.id === id
          ? {
              ...notification,
              read: true,
            }
          : notification
      )
    );
    void markNotificationRead(id).catch(() => undefined);
  };

  /* ==========================================
     MARK ALL READ
  ========================================== */

  const markAllAsRead = () => {
    setNotifications((prev) =>
      prev.map((notification) => ({
        ...notification,
        read: true,
      }))
    );
    void markAllNotificationsRead().catch(() => undefined);
  };

  /* ==========================================
     DELETE NOTIFICATION
  ========================================== */

  const deleteNotification = async (id: number) => {
    const result = await Swal.fire({
      title: "Delete notification?",
      text: "This notification will be permanently deleted.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      focusCancel: true,
    });

    if (!result.isConfirmed) return;

    setNotifications((prev) =>
      prev.filter(
        (notification) =>
          notification.id !== id
      )
    );
    void deleteNotificationRequest(id).catch(() => undefined);
  };

  return (
    <>
      <header className="dashboard-app-navbar relative flex h-24 items-center justify-between border-b border-white/10 bg-[#141222] px-8">

        {/* ======================================
            LEFT
        ====================================== */}

        <div className="flex items-center gap-6">

          <button
            type="button"
            aria-label="Toggle sidebar"
            onClick={() =>
              setCollapsed(!collapsed)
            }
            className="
              dashboard-icon-control
              flex
              h-11
              w-11
              items-center
              justify-center
              rounded-xl
              bg-gray-100
              text-gray-600
              dark:bg-[#1b1a2b]
              dark:text-gray-300
              transition-all
              duration-300
              hover:bg-gray-200
              hover:text-gray-900
              dark:hover:bg-[#25233b]
              dark:hover:text-white
              hover:shadow-lg
            "
          >
            <FaBars />
          </button>

          <div>
            <h1 className="dashboard-page-title text-2xl font-bold text-white">
              {getPageTitle()}
            </h1>

            <p className="text-sm text-gray-400">
              Home / {getPageTitle()}
            </p>
          </div>

        </div>

        {/* ======================================
            SEARCH
        ====================================== */}

        {/* <div className="relative hidden w-96 lg:block">

          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />

          <input
            type="text"
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Search..."
            className="
              w-full
              rounded-xl
              border
              border-transparent
              bg-[#222133]
              py-3
              pl-11
              pr-4
              text-white
              outline-none
              transition
              focus:border-purple-500
            "
          />

        </div> */}

        {/* ======================================
            RIGHT
        ====================================== */}

        <div className="flex items-center gap-6">

          {/* ====================================
              NOTIFICATION
          ==================================== */}

          <div className="relative">

            <button
              type="button"
              aria-label="Toggle notifications"
              aria-expanded={openNotifications}
              onClick={() =>
                setOpenNotifications(
                  (prev) => !prev
                )
              }
              className="
                dashboard-icon-control
                relative
                rounded-xl
                bg-gray-100
                dark:bg-[#1b1a2b]
                p-3
                transition
                hover:bg-gray-200
                dark:hover:bg-[#25233b]
              "
            >

              <FaBell className="text-xl text-gray-600 dark:text-gray-300" />

              {/* UNREAD BADGE */}

              {unreadCount > 0 && (
                <span
                  className="
                    dashboard-notification-count
                    absolute
                    -right-1
                    -top-1
                    flex
                    h-5
                    min-w-5
                    items-center
                    justify-center
                    rounded-full
                    bg-red-500
                    px-1
                    text-[10px]
                    font-bold
                    text-white
                  "
                >
                  {unreadCount > 9
                    ? "9+"
                    : unreadCount}
                </span>
              )}

            </button>

            {/* ==================================
                NOTIFICATION DROPDOWN
            ================================== */}

            {openNotifications && (
              <div
                className="
                  dashboard-notifications-menu
                  absolute
                  right-0
                  top-14
                  z-50
                  w-[380px]
                  overflow-hidden
                  rounded-2xl
                  border
                  border-white/10
                  bg-[#171528]
                  shadow-2xl
                "
              >

                {/* HEADER */}

                <div
                  className="
                    dashboard-notifications-header
                    flex
                    items-center
                    justify-between
                    border-b
                    border-white/10
                    px-5
                    py-4
                  "
                >

                  <div>
                    <h3 className="dashboard-notifications-heading font-semibold text-white">
                      Notifications
                    </h3>

                    <p className="dashboard-notifications-unread-count mt-0.5 text-xs text-gray-500">
                      {unreadCount} unread
                    </p>
                  </div>

                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="
                        flex
                        items-center
                        gap-1.5
                        text-xs
                        text-purple-400
                        transition
                        hover:text-purple-300
                      "
                    >
                      <FaCheckDouble />

                      Mark all read
                    </button>
                  )}

                </div>

                {/* NOTIFICATION LIST */}

                <div className="dashboard-notifications-list max-h-[400px] overflow-y-auto">

                  {notifications.length === 0 ? (

                    /* EMPTY STATE */

                    <div className="flex flex-col items-center justify-center px-6 py-12">

                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-purple-500/10">

                        <FaBell className="text-xl text-purple-400" />

                      </div>

                      <p className="font-medium text-white">
                        {notificationsLoading
                          ? "Loading notifications..."
                          : "No notifications"}
                      </p>

                      <p className="mt-1 text-center text-xs text-gray-500">
                        {notificationsLoading
                          ? "Checking for recent activity."
                          : "You're all caught up!"}
                      </p>

                    </div>

                  ) : (

                    notifications.map(
                      (notification) => (
                        <div
                          key={
                            notification.id
                          }
                          className={`
                            dashboard-notification-item
                            group
                            relative
                            border-b
                            border-white/5
                            px-5
                            py-4
                            transition
                            ${
                              notification.read
                                ? ""
                                : "dashboard-notification-item-unread bg-purple-500/[0.06]"
                            }
                            hover:bg-white/[0.04]
                          `}
                        >

                          <div className="flex gap-3">

                            {/* STATUS DOT */}

                            <div className="pt-1">

                              <div
                                className={`
                                  h-2.5
                                  w-2.5
                                  rounded-full
                                  ${
                                    notification.type ===
                                    "success"
                                      ? "bg-green-400"
                                      : notification.type ===
                                        "warning"
                                      ? "bg-yellow-400"
                                      : "bg-purple-400"
                                  }
                                `}
                              />

                            </div>

                            {/* CONTENT */}

                            <div className="min-w-0 flex-1">

                              <div className="flex items-start justify-between gap-3">

                                <p
                                  className={`
                                    dashboard-notification-title
                                    text-sm
                                    ${
                                      notification.read
                                        ? "font-medium text-gray-300"
                                        : "font-semibold text-white"
                                    }
                                  `}
                                >
                                  {
                                    notification.title
                                  }
                                </p>

                                <button
                                  onClick={() =>
                                    deleteNotification(
                                      notification.id
                                    )
                                  }
                                  className="
                                    opacity-0
                                    transition
                                    group-hover:opacity-100
                                    text-gray-500
                                    hover:text-red-400
                                  "
                                >
                                  <FaTimes className="text-xs" />
                                </button>

                              </div>

                              <p className="dashboard-notification-message mt-1 text-xs leading-5 text-gray-500">
                                {
                                  notification.message
                                }
                              </p>

                              <div className="mt-2 flex items-center justify-between">

                                <span className="dashboard-notification-time text-[11px] text-gray-600">
                                  {
                                    notification.time
                                  }
                                </span>

                                {!notification.read && (
                                  <button
                                    onClick={() =>
                                      markAsRead(
                                        notification.id
                                      )
                                    }
                                    className="
                                      flex
                                      items-center
                                      gap-1
                                      text-[11px]
                                      text-purple-400
                                      hover:text-purple-300
                                    "
                                  >
                                    <FaCheck />

                                    Mark read
                                  </button>
                                )}

                              </div>

                            </div>

                          </div>

                        </div>
                      )
                    )
                  )}

                </div>

                {/* FOOTER */}

                {notifications.length > 0 && (
                  <div className="dashboard-notifications-footer border-t border-white/10 px-5 py-3 text-center">

                    <button
                      onClick={() =>
                        setOpenNotifications(
                          false
                        )
                      }
                      className="
                        text-xs
                        font-medium
                        text-gray-500
                        transition
                        hover:text-white
                      "
                    >
                      Close
                    </button>

                  </div>
                )}

              </div>
            )}

          </div>

          {/* ====================================
              PROFILE
          ==================================== */}

          <div
            onClick={() =>
              setOpenProfile(true)
            }
            className="
              dashboard-user-trigger
              flex
              cursor-pointer
              items-center
              gap-3
              rounded-xl
              p-2
              transition
              hover:bg-white/10
            "
          >

            <div
              className="
                flex
                h-12
                w-12
                items-center
                justify-center
                overflow-hidden
                rounded-full
                bg-blue-600
                font-bold
                text-white
              "
            >
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={user.full_name || "Profile photo"}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </div>

            <div>

              <h3 className="font-semibold text-white">
                {user.full_name}
              </h3>

              <p className="text-sm capitalize text-gray-400">
                {user.role}
              </p>

            </div>

          </div>

        </div>

      </header>

      <ProfileDrawer
        open={openProfile}
        onClose={() =>
          setOpenProfile(false)
        }
        onProfileUpdated={setUser}
      />
    </>
  );
};

export default Navbar;