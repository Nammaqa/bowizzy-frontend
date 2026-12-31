import DashNav from "@/components/dashnav/dashnav";
import { getProfileProgress } from "@/services/dashboardServices";
import {
  getInterviewScheduleById,
  getInterviewSlotById,
  getInterviewSlotsByUserId,
  getNextInterviewsByUserId,
  updateInterviewSlot,
} from "@/services/interviewPrepService";
import { getResumeTemplates } from "@/services/resumeServices";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Linkedin,
  Sparkles,
  Users,
  Video,
  UserRound,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const profileSectionLabels: Record<string, string> = {
  personal_details: "Personal details",
  education: "Education",
  experience: "Experience",
  projects: "Projects",
  skills_links: "Skills and links",
  certifications: "Certifications",
};

const quickActions = [
  {
    label: "Complete profile",
    description: "Add details to strengthen your profile",
    icon: UserRound,
    href: "/profile/form",
  },
  {
    label: "Practice interview",
    description: "Prepare with a mock interview",
    icon: Video,
    href: "/interviews/mock-interview",
  },
  {
    label: "Build a resume",
    description: "Create or update your resume",
    icon: FileText,
    href: "/ResumeBuilder",
  },
  {
    label: "Optimize LinkedIn",
    description: "Polish your professional presence",
    icon: Linkedin,
    href: "/linkedin-optimization",
  },
];

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

type InterviewSlot = {
  [key: string]: unknown;
  start_time_utc?: string | number | Date | null;
  start_time?: string | number | Date | null;
  start?: string | number | Date | null;
  scheduled_at?: string | number | Date | null;
  scheduled_for?: string | number | Date | null;
  slot_time?: string | number | Date | null;
  date?: string | number | Date | null;
  displayDate?: string;
  start_datetime?: string | number | Date | null;
  time?: string | number | Date | null;
  slot_date?: string | number | Date | null;
  slotDate?: string | number | Date | null;
  end_time_utc?: string | number | Date | null;
  end?: string | number | Date | null;
  slot_end?: string | number | Date | null;
  interview_status?: string | null;
  status?: string | null;
  interview_slot_id?: string | number | null;
  interview_schedule_id?: string | number | null;
  title?: string | null;
  slot_title?: string | null;
  interview_title?: string | null;
  subject?: string | null;
  name?: string | null;
  __date?: Date | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isInterviewSlot = (value: unknown): value is InterviewSlot =>
  isRecord(value) &&
  [
    "start_time_utc",
    "interview_schedule_id",
    "interview_slot_id",
    "scheduled_at",
    "slot_time",
    "date",
  ].some((key) => key in value);

const toDate = (value: unknown): Date | null => {
  if (
    typeof value !== "string" &&
    typeof value !== "number" &&
    !(value instanceof Date)
  ) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getSlotDate = (slot: InterviewSlot) => {
  const dateCandidates = [
    slot.start_time_utc,
    slot.start_time,
    slot.start,
    slot.scheduled_at,
    slot.scheduled_for,
    slot.slot_time,
    slot.date,
    slot.start_datetime,
    slot.time,
    slot.slot_date,
    slot.slotDate,
  ];

  for (const candidate of dateCandidates) {
    if (!candidate) continue;
    const date = toDate(candidate);
    if (date) return date;
  }

  return null;
};

const findNextInterview = (response: unknown): InterviewSlot | null => {
  let slots: InterviewSlot[] = [];

  if (Array.isArray(response)) {
    slots = response.filter(isInterviewSlot);
  } else if (isRecord(response) && Array.isArray(response.data)) {
    slots = response.data.filter(isInterviewSlot);
  } else if (isInterviewSlot(response)) {
    slots = [response];
  }

  const now = new Date();
  const upcoming = slots
    .map((slot) => ({ ...slot, __date: getSlotDate(slot) }))
    .filter((slot) => {
      if (!slot.__date || slot.__date <= now) return false;
      const status = String(slot.interview_status ?? slot.status ?? "").toLowerCase();
      return !["cancel", "end", "complete", "expired"].some((value) =>
        status.includes(value)
      );
    })
    .sort((a, b) => a.__date.getTime() - b.__date.getTime());

  const next = upcoming[0];
  if (!next) return null;

  const start = next.__date!;
  const endValue = next.end_time_utc ?? next.end ?? next.slot_end;
  const end = toDate(endValue);
  const date =
    end
      ? `${start.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })} · ${start.toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })}–${end.toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        })}`
      : start.toLocaleString();
  const title = [
    next.title,
    next.slot_title,
    next.interview_title,
    next.subject,
    next.name,
  ].find((candidate): candidate is string => Boolean(candidate));

  return {
    ...next,
    title: title || "Mock interview",
    displayDate: date,
  };
};

export default function Dashboard() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [profileProgress, setProfileProgress] = useState({
    percentage: 0,
    pendingSections: [] as string[],
  });
  const [upcomingInterview, setUpcomingInterview] =
    useState<InterviewSlot | null>(null);
  const [interviewsLoaded, setInterviewsLoaded] = useState(false);
  const [resumes, setResumes] = useState<unknown[] | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [dashboardSearch, setDashboardSearch] = useState("");
  const progress = Math.max(0, Math.min(100, profileProgress.percentage));
  const enterFromBottom = reduceMotion ? false : { opacity: 0, y: 16 };
  const searchTerm = dashboardSearch.trim().toLowerCase();
  const filteredQuickActions = quickActions.filter((action) =>
    `${action.label} ${action.description}`.toLowerCase().includes(searchTerm)
  );

  useEffect(() => {
    const user = readStoredUser();
    const userId = user?.user_id;
    const token = user?.token;
    if (!userId || !token) return;

    let active = true;

    getProfileProgress(userId, token)
      .then((response) => {
        if (!active) return;
        setProfileProgress({
          percentage: Math.max(0, Math.min(100, Number(response?.percentage) || 0)),
          pendingSections: Array.isArray(response?.pendingSectionsList)
            ? response.pendingSectionsList
            : [],
        });
      })
      .catch((error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem("user");
          localStorage.removeItem("token");
          window.location.replace("/login");
        } else {
          console.warn("Failed to load profile progress", error);
        }
      });

    getResumeTemplates(userId, token)
      .then((list) => {
        if (active) setResumes(Array.isArray(list) ? list : []);
      })
      .catch((error) => {
        console.warn("Failed to load resume templates", error);
        if (active) setResumes(null);
      });

    getNextInterviewsByUserId(userId, token)
      .then((response) => {
        if (!active) return;
        setUpcomingInterview(findNextInterview(response));
        setInterviewsLoaded(true);
      })
      .catch(async () => {
        try {
          const response = await getInterviewSlotsByUserId(userId, token);
          if (active) setUpcomingInterview(findNextInterview(response));
        } catch (error) {
          console.warn("Failed to load upcoming interviews", error);
        } finally {
          if (active) setInterviewsLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCancel = async () => {
    const slotId = upcomingInterview?.interview_slot_id;
    if (!slotId) {
      setShowCancelModal(false);
      return;
    }

    setCancelling(true);
    try {
      const user = readStoredUser();
      if (user?.user_id && user?.token) {
        await updateInterviewSlot(user.user_id, user.token, slotId, {
          interview_status: "cancelled",
        });
      }
      setUpcomingInterview(null);
      setShowCancelModal(false);
    } catch (error) {
      console.error("Failed to cancel interview", error);
      setShowCancelModal(false);
    } finally {
      setCancelling(false);
    }
  };

  const openInterviewDetails = async () => {
    const slotId = upcomingInterview?.interview_slot_id;
    const scheduleId = upcomingInterview?.interview_schedule_id;
    const user = readStoredUser();

    try {
      if (slotId && user?.user_id && user?.token) {
        await getInterviewSlotById(user.user_id, user.token, slotId);
        navigate(`/interview-prep/interview-details/${slotId}`);
        return;
      }

      if (scheduleId && user?.user_id && user?.token) {
        const response = await getInterviewScheduleById(
          user.user_id,
          user.token,
          scheduleId
        );
        const resolvedSlotId =
          response?.interview_slot_id ?? response?.interview_slot?.id;
        if (resolvedSlotId) {
          await getInterviewSlotById(user.user_id, user.token, resolvedSlotId);
          navigate(`/interview-prep/interview-details/${resolvedSlotId}`);
          return;
        }
      }

      navigate("/interview-prep");
    } catch (error) {
      console.error("Failed to load interview details", error);
      navigate("/interview-prep");
    }
  };

  return (
    <div className="min-h-screen bg-[#fff9f4]">
      <DashNav
        heading="Dashboard"
        dashboardSearch={dashboardSearch}
        onDashboardSearch={setDashboardSearch}
        hasUpcomingInterview={Boolean(upcomingInterview)}
        onGreetingNameChange={setFirstName}
        onUpcomingInterviewClick={() =>
          document
            .getElementById("upcoming-interview")
            ?.scrollIntoView({
              behavior: reduceMotion ? "auto" : "smooth",
              block: "center",
            })
        }
      />

      <main className="mx-auto max-w-[1480px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
        <motion.section
          initial={enterFromBottom}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeOut" }}
          className="relative isolate overflow-hidden rounded-[26px] border border-orange-100 bg-gradient-to-br from-[#fff0df] via-[#fff8f1] to-[#ffe1c1] px-6 py-7 shadow-sm sm:px-9 sm:py-8"
        >
          <div
            aria-hidden="true"
            className="absolute -right-10 -top-20 -z-10 h-64 w-64 rounded-full bg-white/50 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="absolute bottom-[-4rem] right-[22%] -z-10 h-48 w-48 rounded-full bg-orange-200/40 blur-2xl"
          />
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-3xl font-bold tracking-tight text-[#241b16] sm:text-4xl">
                Welcome back{firstName ? `, ${firstName}` : ""}! 👋
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#6e5c4d] sm:text-base">
                Keep building momentum. Your profile, interview prep, and career
                tools are ready when you are.
              </p>
            </div>
            <div className="flex flex-col gap-5 md:items-end">
              <div className="text-left md:text-right">
                <p className="font-serif text-lg font-semibold italic tracking-wide text-[#59351f] sm:text-xl">
                  Prepare <span className="px-1 text-[#e85b00]">·</span>
                  Practice <span className="px-1 text-[#e85b00]">·</span>
                  Grow
                </p>
                <div className="ml-1 mt-2 h-1 w-40 rotate-[-3deg] rounded-full bg-[#e85b00] md:ml-auto" />
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => navigate("/profile/form")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#e85b00] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#c94d00] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                >
                  Complete profile
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => navigate("/interviews/mock-interview")}
                  className="inline-flex items-center gap-2 rounded-xl border border-orange-200 bg-white/80 px-4 py-2.5 text-sm font-semibold text-[#9c4a12] transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                >
                  Explore interviews
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.section>

        <section
          aria-label="Career dashboard summary"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {[
            {
              label: "Profile complete",
              value: `${progress}%`,
              detail:
                progress === 100
                  ? "All profile sections are complete"
                  : "Keep your career details up to date",
              icon: Sparkles,
            },
            {
              label: "Saved resumes",
              value: resumes === null ? "—" : resumes.length,
              detail:
                resumes === null
                  ? "Resume count unavailable"
                  : resumes.length === 1
                    ? "Resume in your library"
                    : "Resumes in your library",
              icon: FileText,
            },
            {
              label: "Next mock interview",
              value: upcomingInterview
                ? "Scheduled"
                : interviewsLoaded
                  ? "Not scheduled"
                  : "Loading…",
              detail:
                upcomingInterview?.displayDate ||
                (interviewsLoaded
                  ? "Book a session when you’re ready"
                  : "Checking your schedule"),
              icon: Video,
            },
          ].map((item, index) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.label}
                initial={enterFromBottom}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.4,
                  delay: reduceMotion ? 0 : 0.07 * (index + 1),
                }}
                whileHover={reduceMotion ? undefined : { y: -3 }}
                className="flex min-h-[112px] items-center gap-4 rounded-2xl border border-orange-100 bg-white p-4 shadow-[0_8px_24px_rgba(87,51,20,0.05)] sm:p-5"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-[#e85b00]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#89786b]">
                    {item.label}
                  </p>
                  <p className="mt-1 truncate text-xl font-bold text-[#29221d]">
                    {item.value}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#8e8177]">
                    {item.detail}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <motion.article
            initial={enterFromBottom}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.42, delay: 0.12 }}
            className="rounded-2xl border border-orange-100 bg-white p-5 shadow-[0_8px_24px_rgba(87,51,20,0.05)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#d95500]">
                  Your progress
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#29221d]">
                  Profile overview
                </h2>
              </div>
              <button
                onClick={() => navigate("/profile")}
                className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#d95500] transition hover:text-[#bd4d08]"
              >
                View profile
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-[150px_1fr] sm:items-center">
              <div className="relative mx-auto h-36 w-36">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    fill="none"
                    stroke="#fff0e2"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="50"
                    pathLength="100"
                    fill="none"
                    stroke="url(#dashboard-progress-gradient)"
                    strokeWidth="10"
                    strokeDasharray="100"
                    strokeDashoffset={100 - progress}
                    strokeLinecap="round"
                    className="transition-[stroke-dashoffset] duration-1000 ease-out"
                  />
                  <defs>
                    <linearGradient
                      id="dashboard-progress-gradient"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop offset="0%" stopColor="#e87511" />
                      <stop offset="100%" stopColor="#c94d00" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-[#d95500]">
                    {progress}%
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#968578]">
                    complete
                  </span>
                </div>
              </div>

              <div>
                <p className="text-sm leading-6 text-[#75675d]">
                  {progress === 100
                    ? "Your profile is looking great. Keep it current as your experience grows."
                    : "A complete profile helps you present your experience and strengths clearly."}
                </p>
                {profileProgress.pendingSections.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {profileProgress.pendingSections.slice(0, 4).map((section) => (
                      <span
                        key={section}
                        className="rounded-full border border-orange-100 bg-[#fff8f2] px-3 py-1 text-xs font-medium text-[#765b47]"
                      >
                        {profileSectionLabels[section] || section}
                      </span>
                    ))}
                    {profileProgress.pendingSections.length > 4 && (
                      <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-medium text-[#a75a20]">
                        +{profileProgress.pendingSections.length - 4} more
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    All profile sections are complete
                  </p>
                )}
                {progress < 100 && (
                  <button
                    onClick={() => navigate("/profile/form")}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#fff0e2] px-3.5 py-2 text-sm font-semibold text-[#c5520b] transition hover:bg-[#ffe4cb]"
                  >
                    Continue profile
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </motion.article>

          <motion.article
            id="upcoming-interview"
            initial={enterFromBottom}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.42, delay: 0.18 }}
            className="flex flex-col rounded-2xl border border-orange-100 bg-white p-5 shadow-[0_8px_24px_rgba(87,51,20,0.05)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#d95500]">
                  Keep practicing
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#29221d]">
                  Upcoming interview
                </h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#e85b00]">
                <CalendarDays className="h-5 w-5" />
              </span>
            </div>

            {upcomingInterview ? (
              <div className="mt-5 flex flex-1 flex-col rounded-xl bg-gradient-to-br from-[#fff8f1] to-[#fff0e2] p-4">
                <p className="text-base font-bold text-[#30251d]">
                  {upcomingInterview.title}
                </p>
                <p className="mt-2 inline-flex items-center gap-2 text-sm text-[#786657]">
                  <Clock3 className="h-4 w-4 text-[#d95500]" />
                  {upcomingInterview.displayDate}
                </p>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <button
                    onClick={openInterviewDetails}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#e85b00] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#c94d00]"
                  >
                    View details
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {upcomingInterview.interview_slot_id && (
                    <button
                      onClick={() => setShowCancelModal(true)}
                      className="rounded-lg border border-orange-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#8b5a37] transition hover:bg-orange-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 flex flex-1 flex-col items-start justify-center rounded-xl bg-[#fff8f1] p-5">
                <p className="text-sm leading-6 text-[#78695d]">
                  {interviewsLoaded
                    ? "No upcoming mock interviews yet. Start practicing whenever you’re ready."
                    : "Checking your interview schedule…"}
                </p>
                {interviewsLoaded && (
                  <button
                    onClick={() => navigate("/interviews/mock-interview")}
                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#d95500] hover:text-[#a84000]"
                  >
                    Explore mock interviews
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </motion.article>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#d95500]">
                Pick up where you left off
              </p>
              <h2 className="mt-1 text-xl font-bold text-[#29221d]">
                Quick access
              </h2>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {filteredQuickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <motion.button
                  key={action.label}
                  initial={enterFromBottom}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.4,
                    delay: reduceMotion ? 0 : 0.05 * index,
                  }}
                  whileHover={reduceMotion ? undefined : { y: -3 }}
                  onClick={() => navigate(action.href)}
                  className="group flex min-h-[104px] items-center gap-4 rounded-2xl border border-orange-100 bg-white p-4 text-left shadow-[0_8px_24px_rgba(87,51,20,0.04)] transition-shadow hover:shadow-[0_12px_28px_rgba(87,51,20,0.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#fff0e2] text-[#ef6810] transition group-hover:bg-[#ffe4cb]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[#30251d]">
                      {action.label}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[#8e8177]">
                      {action.description}
                    </span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#bd9a7f] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#d95500]" />
                </motion.button>
              );
            })}
          </div>
          {filteredQuickActions.length === 0 && (
            <p className="rounded-2xl border border-orange-100 bg-white px-5 py-6 text-sm text-[#65564b]">
              No dashboard actions match “{dashboardSearch}”.
            </p>
          )}
        </section>

        <section className="grid gap-5 lg:grid-cols-3">
          <motion.article
            initial={enterFromBottom}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, delay: 0.08 }}
            className="rounded-2xl border border-orange-100 bg-white p-5 shadow-[0_8px_24px_rgba(87,51,20,0.05)]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#e85b00]">
              <FileText className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-[#29221d]">
              Build a winning resume
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#78695d]">
              Create a polished, ATS-friendly resume tailored to your next role.
              {resumes !== null &&
                ` You have ${resumes.length} ${
                  resumes.length === 1 ? "resume" : "resumes"
                } saved.`}
            </p>
            <button
              onClick={() => navigate("/ResumeBuilder")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#e85b00] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#c94d00]"
            >
              Open resume builder
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.article>

          <motion.article
            initial={enterFromBottom}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, delay: 0.14 }}
            className="rounded-2xl border border-orange-100 bg-white p-5 shadow-[0_8px_24px_rgba(87,51,20,0.05)]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#e85b00]">
              <Linkedin className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-[#29221d]">
              Boost your LinkedIn presence
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#78695d]">
              Review and improve your professional profile. Your dashboard
              doesn’t have a LinkedIn score yet.
            </p>
            <button
              onClick={() => navigate("/linkedin-optimization")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-orange-200 bg-[#fff8f1] px-3.5 py-2 text-sm font-semibold text-[#a94f12] transition hover:bg-[#fff0e2]"
            >
              Explore optimization
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.article>

          <motion.article
            initial={enterFromBottom}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, delay: 0.2 }}
            className="rounded-2xl border border-orange-100 bg-white p-5 shadow-[0_8px_24px_rgba(87,51,20,0.05)]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#e85b00]">
              <Users className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-[#29221d]">
              Connect &amp; grow
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#78695d]">
              Join the NammaQA community or find an upcoming event to learn and
              network.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() =>
                  window.open(
                    "https://whatsapp.com/channel/0029VaBY9Vl6GcGDnAzEQY1N",
                    "_blank",
                    "noopener,noreferrer"
                  )
                }
                className="rounded-lg bg-[#e85b00] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#c94d00]"
              >
                Join community
              </button>
              <button
                onClick={() =>
                  window.open("https://nammaqa.com/meetups/", "_blank", "noopener,noreferrer")
                }
                className="rounded-lg border border-orange-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#a94f12] transition hover:bg-[#fff8f1]"
              >
                View events
              </button>
            </div>
          </motion.article>
        </section>

        <motion.aside
          initial={enterFromBottom}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, delay: 0.24 }}
          className="flex flex-col gap-3 rounded-2xl border border-orange-100 bg-gradient-to-r from-[#fff4e9] to-white p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-bold text-[#33251b]">Career insights</p>
            <p className="mt-1 text-sm text-[#827064]">
              Personalized tips and growth strategies are coming soon.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#a45a22]">
            <Clock3 className="h-3.5 w-3.5" />
            Coming soon
          </span>
        </motion.aside>
      </main>

      {showCancelModal && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[#21170f]/35 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => setShowCancelModal(false)}
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-orange-100 bg-white p-7 text-center shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-interview-title"
          >
            <button
              onClick={() => setShowCancelModal(false)}
              className="absolute right-4 top-4 rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              aria-label="Close dialog"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-[#d95500]">
              <CalendarDays className="h-6 w-6" />
            </span>
            <h2
              id="cancel-interview-title"
              className="mt-4 text-xl font-bold text-[#29221d]"
            >
              Cancel this interview?
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#78695d]">
              Are you sure you want to cancel your upcoming mock interview?
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                className="rounded-xl border border-orange-200 px-4 py-2.5 text-sm font-semibold text-[#825b40] transition hover:bg-orange-50"
              >
                Keep interview
              </button>
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="rounded-xl bg-[#e85b00] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c94d00] disabled:cursor-not-allowed disabled:opacity-60"
                aria-busy={cancelling}
              >
                {cancelling ? "Cancelling…" : "Cancel interview"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
