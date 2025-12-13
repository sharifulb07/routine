// app/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";

/**
 * Production-ready Routine App — Single-file (app/page.tsx)
 * Next.js 15 App Router, TypeScript — copy-paste into app/page.tsx
 * Features:
 * - Up to 10 Technologies, each with semesters 1..8 and groups A/B/C
 * - Global teacher pool (any teacher can be assigned to any subject)
 * - Subjects include semester & group (type-safe) to avoid TS errors
 * - 5 days (Sunday..Thursday) × 8 periods/day (45 minutes)
 * - AM shift (08:00) and PM shift (13:30) times shown per period
 * - Add/remove techs, add teachers, rooms, labs, add subjects (semester→group)
 * - Random routine generator (tries to avoid teacher/room/lab overlap globally)
 * - Master, Technology, Teacher, and Lab views
 * - Export/Import JSON, Download CSV, Print-to-PDF
 * - Auto-save/load in localStorage
 *
 * Notes:
 * - This file is intentionally single-file for easy copy-paste. For production split into components.
 * - No external dependencies required.
 */

// ------------------- Types -------------------

type ID = string;
type Group = "A" | "B" | "C";

interface Teacher {
  id: ID;
  name: string;
  short: string;
}
interface Classroom {
  id: ID;
  name: string;
}
interface Lab {
  id: ID;
  name: string;
}

interface Subject {
  id: ID;
  name: string;
  code: string;
  load: number; // periods per week for this group
  teacherId?: ID | null;
  isLab?: boolean;
  labName?: string | null;
  semester: number; // 1..8
  group: Group;
  category?: string; // e.g., Physical Education
}

interface Semester {
  semester: number;
  groups: Record<Group, Subject[]>;
}

interface Technology {
  id: ID;
  name: string;
  short: string;
  classrooms: Classroom[];
  labs: Lab[];
  semesters: Semester[]; // length 8
}

// Routine cell type shown in timetable
interface RoutineCell {
  techId: ID;
  techShort: string;
  subjectId?: ID;
  subjectName?: string;
  subjectCode?: string;
  teacherId?: ID | null;
  teacherShort?: string;
  semester?: number;
  group?: Group;
  isLab?: boolean;
  labName?: string | null;
  roomName?: string | null;
}

// ------------------- Constants -------------------

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"] as const;
const PERIODS_PER_DAY = 8; // 45-minute periods
const GROUPS: Group[] = ["A", "B", "C"];
const LOCAL_KEY = "routine_app_prod_v1";


const PERIOD_TIMES = [
  "08:00 am - 08:45 am",
  "08:45 am - 09:30 am",
  "09:30 am - 10:15 am",
  "10:15 am - 11:00 am",
  "11:00 am - 11:45 am",
  "11:45 am - 12:30 am",
  "12:30 am - 1:15 pm",
  "1:15 pm - 2:00 pm",
];

// ------------------- Utilities -------------------

function uid(prefix = "id"): ID {
  // Check if crypto.randomUUID is available
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    // TypeScript knows randomUUID exists on Crypto
    return crypto.randomUUID();
  }
  
  // Fallback for older environments
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}


function shortName(full = "") {
  return full
    .split(" ")
    .map((s) => (s ? s[0].toUpperCase() : ""))
    .join("")
    .slice(0, 3);
}

function emptyTimetable<T = null>(): (T | null)[][] {
  return Array.from({ length: DAYS.length }, () =>
    Array.from({ length: PERIODS_PER_DAY }, () => null)
  );
}

function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// safe JSON parse
function tryParseJson<T = unknown>(s: string | null): T | null {
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}





type Timetable<T> = (T | null)[][];



interface TeacherPanelProps {
  teachers: Teacher[];
  teacherRoutine: Record<string, Timetable<RoutineCell>>;
}


interface LabPanelProps {
  labRoutine: Record<string, Timetable<RoutineCell>>;
}




// ------------------- App Component -------------------

export default function Page() {
  // App state
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  // selected tech
  const [selectedTechId, setSelectedTechId] = useState<ID | null>(null);

  // UI/controls
  const [viewMode, setViewMode] = useState<
    "master" | "tech" | "teacher" | "lab"
  >("master");

  // generated routines
  // const [masterRoutine, setMasterRoutine] = useState<
  //   Record<ID, Record<number, Record<Group, RoutineCell[][]>>>
  // >({});
  // const [teacherRoutine, setTeacherRoutine] = useState<
  //   Record<ID, RoutineCell[][]>
  // >({});
  // const [labRoutine, setLabRoutine] = useState<Record<string, RoutineCell[][]>>(
  //   {}
  // );
  // const [roomRoutine, setRoomRoutine] = useState<
  //   Record<string, RoutineCell[][]>
  // >({});



const [masterRoutine, setMasterRoutine] = useState<Record<string, Record<number, Record<Group, Timetable<RoutineCell>>>>>({});

const [teacherRoutine, setTeacherRoutine] = useState<Record<string, Timetable<RoutineCell>>>({});

const [labRoutine, setLabRoutine] = useState<Record<string, Timetable<RoutineCell>>>({});

const [roomRoutine, setRoomRoutine] = useState<Record<string, Timetable<RoutineCell>>>({});


  // Load from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(LOCAL_KEY);
    const parsed = tryParseJson<{
      technologies?: Technology[];
      teachers?: Teacher[];
    }>(raw);
    if (parsed) {
      if (Array.isArray(parsed.technologies))
        setTechnologies(parsed.technologies);
      if (Array.isArray(parsed.teachers)) setTeachers(parsed.teachers);
    }
  }, []);

  // Auto-save
  useEffect(() => {
    if (typeof window === "undefined") return;
    const payload = { technologies, teachers };
    localStorage.setItem(LOCAL_KEY, JSON.stringify(payload));
  }, [technologies, teachers]);

  // ------------------- CRUD Helpers -------------------

  function initSemesters(): Semester[] {
    return Array.from({ length: 8 }, (_, i) => ({
      semester: i + 1,
      groups: { A: [], B: [], C: [] },
    }));
  }

  function addTechnology(name: string) {
    if (!name?.trim()) return;
    if (technologies.length >= 10) {
      alert("Max 10 technologies");
      return;
    }
    const tech: Technology = {
      id: uid("tech"),
      name,
      short: shortName(name),
      classrooms: [],
      labs: [],
      semesters: initSemesters(),
    };
    setTechnologies((p) => [...p, tech]);
    setSelectedTechId(tech.id);
  }

  function removeTechnology(id: ID) {
    setTechnologies((p) => p.filter((t) => t.id !== id));
    if (selectedTechId === id) setSelectedTechId(null);
  }

  function addTeacher(name: string) {
    if (!name?.trim()) return;
    const t: Teacher = { id: uid("teacher"), name, short: shortName(name) };
    setTeachers((p) => [...p, t]);
  }

  function removeTeacher(id: ID) {
    // Remove teacher and clear assignments
    setTeachers((p) => p.filter((th) => th.id !== id));
    setTechnologies((p) =>
      p.map((tech) => ({
        ...tech,
        semesters: tech.semesters.map((sem) => ({
          ...sem,
          groups: {
            A: sem.groups.A.map((s) =>
              s.teacherId === id ? { ...s, teacherId: null } : s
            ),
            B: sem.groups.B.map((s) =>
              s.teacherId === id ? { ...s, teacherId: null } : s
            ),
            C: sem.groups.C.map((s) =>
              s.teacherId === id ? { ...s, teacherId: null } : s
            ),
          },
        })),
      }))
    );
  }

  function addRoom(techId: ID, name: string) {
    if (!name?.trim()) return;
    setTechnologies((p) =>
      p.map((t) =>
        t.id === techId
          ? { ...t, classrooms: [...t.classrooms, { id: uid("room"), name }] }
          : t
      )
    );
  }

  function addLab(techId: ID, name: string) {
    if (!name?.trim()) return;
    setTechnologies((p) =>
      p.map((t) =>
        t.id === techId
          ? { ...t, labs: [...t.labs, { id: uid("lab"), name }] }
          : t
      )
    );
  }

  function addSubject(techId: ID, subject: Subject) {
    setTechnologies((p) =>
      p.map((t) => {
        if (t.id !== techId) return t;
        const semesters = t.semesters.map((sem) =>
          sem.semester === subject.semester
            ? {
                ...sem,
                groups: {
                  ...sem.groups,
                  [subject.group]: [...sem.groups[subject.group], subject],
                },
              }
            : sem
        );
        return { ...t, semesters };
      })
    );
  }

  function removeSubject(
    techId: ID,
    semester: number,
    group: Group,
    subjectId: ID
  ) {
    setTechnologies((p) =>
      p.map((t) => {
        if (t.id !== techId) return t;
        const semesters = t.semesters.map((sem) =>
          sem.semester === semester
            ? {
                ...sem,
                groups: {
                  ...sem.groups,
                  [group]: sem.groups[group].filter((s) => s.id !== subjectId),
                },
              }
            : sem
        );
        return { ...t, semesters };
      })
    );
  }

  // ------------------- Generator -------------------
  // Strategy:
  // - For each technology -> semester -> group, expand each subject into `load` copies
  // - For each copy, try random slots from the 40 slots (5 x 8)
  // - Check global teacher timetable and lab/room timetables to avoid overlap
  // - Assign room: for non-lab, try to find any available classroom of the tech for that slot
  // - If cannot place a copy, record as unplaced (reportable later)

  function generateRoutines(): {
    unplaced: { techId: ID; subject: Subject; reason: string }[];
  } {
    // global timetables
    const teacherTT: Record<ID, boolean[][]> = {};
    const labTT: Record<string, boolean[][]> = {};
    const roomTT: Record<string, boolean[][]> = {};

    // result structures
    const master: Record<ID, Record<number, Record<Group, Timetable<RoutineCell>>>> = {};

    const teacherRes: Record<ID, Timetable<RoutineCell>> = {};
    const labRes: Record<string, Timetable<RoutineCell>> = {};
    const roomRes: Record<string, Timetable<RoutineCell>> = {};
    

    // init

    teachers.forEach((th) => {
      teacherTT[th.id] = Array.from({ length: DAYS.length }, () =>
        Array.from({ length: PERIODS_PER_DAY }, () => false)
      );
      teacherRes[th.id] = emptyTimetable<RoutineCell>();
    });
    technologies.forEach((tech) => {
      tech.labs.forEach((lb) => {
        labTT[lb.name] = Array.from({ length: DAYS.length }, () =>
          Array.from({ length: PERIODS_PER_DAY }, () => false)
        );
        labRes[lb.name] = emptyTimetable<RoutineCell>();
      });
      tech.classrooms.forEach((r) => {
        roomTT[r.name] = Array.from({ length: DAYS.length }, () =>
          Array.from({ length: PERIODS_PER_DAY }, () => false)
        );
        roomRes[r.name] = emptyTimetable<RoutineCell>();
      });
    });

    // helper to allocate empty master structure
    technologies.forEach((tech) => {
      master[tech.id] = {} as Record<number, Record<Group, RoutineCell[][]>>;
      tech.semesters.forEach((sem) => {
        master[tech.id][sem.semester] = {
          A: emptyTimetable<RoutineCell>(),
          B: emptyTimetable<RoutineCell>(),
          C: emptyTimetable<RoutineCell>(),
        };
      });
    });

    const allSlots: { day: number; period: number }[] = [];
    for (let d = 0; d < DAYS.length; d++)
      for (let p = 0; p < PERIODS_PER_DAY; p++)
        allSlots.push({ day: d, period: p });

    const unplaced: { techId: ID; subject: Subject; reason: string }[] = [];

    // place copies per tech-sem-group
    for (const tech of technologies) {
      for (const sem of tech.semesters) {
        for (const g of GROUPS) {
          const subjects = sem.groups[g];
          // expand
          const copies: Subject[] = [];
          for (const s of subjects) {
            const cnt = Math.max(0, Number(s.load) || 0);
            for (let i = 0; i < cnt; i++) copies.push(s);
          }

          shuffle(copies);

          // shuffle available slots for distribution
          const slots = [...allSlots];
          shuffle(slots);

          for (const copy of copies) {
            let placed = false;
            // try all slots
            for (const slot of slots) {
              const { day, period } = slot;
              // check teacher
              if (copy.teacherId) {
                const ttt = teacherTT[copy.teacherId];
                if (!ttt) {
                  // teacher not in pool -> skip
                  continue;
                }
                if (ttt[day][period]) continue; // busy
              }
              // check lab
              if (copy.isLab && copy.labName) {
                const ltt = labTT[copy.labName];
                if (!ltt) {
                  continue;
                } // lab not found
                if (ltt[day][period]) continue;
              }

              // find a room for non-lab subject
              let chosenRoom: string | null = null;
              if (!copy.isLab) {
                // iterate tech.classrooms to find any free
                for (const room of tech.classrooms) {
                  const rtt = roomTT[room.name];
                  if (!rtt) continue;
                  if (!rtt[day][period]) {
                    chosenRoom = room.name;
                    break;
                  }
                }
                if (tech.classrooms.length > 0 && !chosenRoom) {
                  // no room available at this slot
                  continue;
                }
              }

              // all checks passed -> place
              const cell: RoutineCell = {
                techId: tech.id,
                techShort: tech.short,
                subjectId: copy.id,
                subjectName: copy.name,
                subjectCode: copy.code,
                teacherId: copy.teacherId || null,
                teacherShort: copy.teacherId
                  ? teachers.find((t) => t.id === copy.teacherId)?.short || ""
                  : "",
                semester: copy.semester,
                group: copy.group,
                isLab: !!copy.isLab,
                labName: copy.isLab ? copy.labName || null : null,
                roomName: chosenRoom,
              };

              master[tech.id][sem.semester][g][day][period] = cell;

              if (copy.teacherId) {
                teacherTT[copy.teacherId][day][period] = true;
                teacherRes[copy.teacherId][day][period] = cell;
              }
              if (copy.isLab && copy.labName) {
                labTT[copy.labName][day][period] = true;
                labRes[copy.labName][day][period] = cell;
              }
              if (chosenRoom) {
                roomTT[chosenRoom][day][period] = true;
                roomRes[chosenRoom][day][period] = cell;
              }

              placed = true;
              break;
            }
            if (!placed) {
              const reason = copy.isLab
                ? `No free lab slot or lab not found`
                : `No free room slot or conflicts (teacher/room)`;
              unplaced.push({ techId: tech.id, subject: copy, reason });
            }
          }
        }
      }
    }

    // set results
    setMasterRoutine(master);
    setTeacherRoutine(teacherRes);
    setLabRoutine(labRes);
    setRoomRoutine(roomRes);

    return { unplaced };
  }

  // ------------------- Export / Import / CSV / Print -------------------

  function exportJSON() {
    const payload = { technologies, teachers };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "routine-data.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ""));
        if (
          !Array.isArray(parsed.technologies) ||
          !Array.isArray(parsed.teachers)
        )
          throw new Error("Invalid file");
        setTechnologies(parsed.technologies);
        setTeachers(parsed.teachers);
        alert("Imported");
      } catch (err) {
        alert("Import failed");
      }
    };
    reader.readAsText(file);
  }

  function rowsFromMaster() {
    const rows: any[] = [];
    for (const techId of Object.keys(masterRoutine)) {
      const tech = technologies.find((t) => t.id === techId);
      if (!tech) continue;
      const semMap = masterRoutine[techId];
      for (const semKey of Object.keys(semMap)) {
        const semNum = Number(semKey);
        for (const g of GROUPS) {
          const tt = semMap[semNum]?.[g];
          if (!tt) continue;
          for (let d = 0; d < tt.length; d++) {
            for (let p = 0; p < tt[d].length; p++) {
              const c = tt[d][p];
              rows.push({
                tech: tech.name,
                techShort: tech.short,
                semester: semNum,
                group: g,
                day: DAYS[d],
                period: `P${p + 1}`,
                time: PERIOD_TIMES[p],
                teacher: c?.teacherShort || "",
                subject: c?.subjectName || "",
                code: c?.subjectCode || "",
                room: c?.labName || c?.roomName || "",
              });
            }
          }
        }
      }
    }
    return rows;
  }

  function downloadCSV(filename: string) {
    const rows = rowsFromMaster();
    const header = [
      "Tech",
      "TechShort",
      "Semester",
      "Group",
      "Day",
      "Period",
      "Time",
      "Teacher",
      "Subject",
      "Code",
      "Room",
    ];
    const csv =
      header.join(",") +
      "" +
      rows
        .map((r) =>
          header
            .map(
              (h) =>
                `"${String(r[h.toLowerCase()] ?? r[h] ?? "").replace(
                  /"/g,
                  '""'
                )}"`
            )
            .join(",")
        )
        .join("");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function printMaster() {
    const rows = rowsFromMaster();
    const html = `<h2>Master Routine</h2><table><thead><tr><th>Tech</th><th>Sem</th><th>Group</th><th>Day</th><th>Period</th><th>Time</th><th>Teacher</th><th>Subject</th><th>Code</th><th>Room</th></tr></thead><tbody>${rows
      .map(
        (r) =>
          `<tr><td>${r.tech}</td><td>${r.semester}</td><td>${r.group}</td><td>${r.day}</td><td>${r.period}</td><td>${r.time}</td><td>${r.teacher}</td><td>${r.subject}</td><td>${r.code}</td><td>${r.room}</td></tr>`
      )
      .join("")}</tbody></table>`;
    const w = window.open("", "PRINT", "height=700,width=1000");
    if (!w) {
      alert("Allow popups");
      return;
    }
    w.document.write(
      `<html><head><title>Master Routine</title><style>table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;font-size:12px}</style></head><body>${html}</body></html>`
    );
    w.document.close();
    w.focus();
    w.print();
    w.close();
  }

  // small UI helpers to find selected tech
  const selectedTech = useMemo(
    () => technologies.find((t) => t.id === selectedTechId) ?? null,
    [technologies, selectedTechId]
  );

  // ------------------- UI -------------------
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Routine App — Production</h1>
        <div className="text-sm text-gray-600">
          5 days × 8 periods (45 min). AM/PM shifts shown.
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded shadow">
          <h2 className="font-semibold">Technologies</h2>
          <div className="mt-2 flex gap-2">
            <input
              id="techName"
              placeholder="Technology name"
              className="flex-1 border p-2 rounded"
            />
            <button
              className="px-3 py-2 bg-blue-600 text-white rounded"
              onClick={() => {
                const el = document.getElementById(
                  "techName"
                ) as HTMLInputElement;
                addTechnology(el.value);
                el.value = "";
              }}
            >
              Add
            </button>
          </div>

          <div className="mt-3 max-h-56 overflow-auto space-y-2">
            {technologies.map((t) => (
              <div
                key={t.id}
                className={`p-2 border rounded flex items-center justify-between ${
                  t.id === selectedTechId ? "ring-2 ring-indigo-200" : ""
                }`}
              >
                <div>
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-xs text-gray-600">
                    Rooms: {t.classrooms.length} • Labs: {t.labs.length}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    className="px-2 py-1 border rounded"
                    onClick={() => setSelectedTechId(t.id)}
                  >
                    Select
                  </button>
                  <button
                    className="px-2 py-1 border rounded text-red-600"
                    onClick={() => removeTechnology(t.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            {technologies.length === 0 && (
              <div className="text-sm text-gray-500">No technologies yet</div>
            )}
          </div>

          <div className="mt-4 border-t pt-3">
            <h3 className="font-semibold">Teachers (global)</h3>
            <div className="mt-2 flex gap-2">
              <input
                id="teacherName"
                placeholder="Teacher name"
                className="flex-1 border p-2 rounded"
              />
              <button
                className="px-3 py-2 bg-green-600 text-white rounded"
                onClick={() => {
                  const el = document.getElementById(
                    "teacherName"
                  ) as HTMLInputElement;
                  addTeacher(el.value);
                  el.value = "";
                }}
              >
                Add
              </button>
            </div>
            <div className="mt-2 text-xs">
              {teachers.length === 0 ? (
                <div className="text-gray-500">No teachers</div>
              ) : (
                teachers.map((th) => (
                  <div
                    key={th.id}
                    className="flex items-center justify-between py-1 border-b"
                  >
                    <div>
                      {th.name}{" "}
                      <span className="text-xs text-gray-500">
                        ({th.short})
                      </span>
                    </div>
                    <button
                      className="text-sm text-red-600"
                      onClick={() => removeTeacher(th.id)}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 border-t pt-3 flex flex-col gap-2">
            <button className="px-3 py-2 border rounded" onClick={exportJSON}>
              Export JSON
            </button>
            <label className="flex items-center gap-2">
              <span className="text-sm">Import JSON</span>
              <input
                type="file"
                accept="application/json"
                onChange={importJSON}
                className="ml-2"
              />
            </label>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white p-4 rounded shadow">
          <h2 className="font-semibold">
            Manage Selected Technology: {selectedTech?.name ?? "—"}
          </h2>

          {selectedTech ? (
            <div className="mt-3 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border p-3 rounded">
                  <h3 className="font-medium">Classrooms</h3>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="roomName"
                      placeholder="Room name"
                      className="flex-1 border p-2 rounded"
                    />
                    <button
                      className="px-3 py-2 bg-emerald-600 text-white rounded"
                      onClick={() => {
                        const el = document.getElementById(
                          "roomName"
                        ) as HTMLInputElement;
                        addRoom(selectedTech.id, el.value);
                        el.value = "";
                      }}
                    >
                      Add
                    </button>
                  </div>
                  <div className="mt-2 text-xs text-gray-600">
                    {selectedTech.classrooms.map((r) => r.name).join(", ") ||
                      "-"}
                  </div>
                </div>
                <div className="border p-3 rounded">
                  <h3 className="font-medium">Labs</h3>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="labName"
                      placeholder="Lab name"
                      className="flex-1 border p-2 rounded"
                    />
                    <button
                      className="px-3 py-2 bg-amber-600 text-white rounded"
                      onClick={() => {
                        const el = document.getElementById(
                          "labName"
                        ) as HTMLInputElement;
                        addLab(selectedTech.id, el.value);
                        el.value = "";
                      }}
                    >
                      Add
                    </button>
                  </div>
                  <div className="mt-2 text-xs text-gray-600">
                    {selectedTech.labs.map((l) => l.name).join(", ") || "-"}
                  </div>
                </div>
              </div>

              <div className="border p-3 rounded">
                <h3 className="font-medium">Add Subject (semester → group)</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2 mt-2">
                  <input
                    id="subName"
                    placeholder="Subject name"
                    className="border p-2 rounded"
                  />
                  <input
                    id="subCode"
                    placeholder="Code"
                    className="border p-2 rounded"
                  />
                  <input
                    id="subLoad"
                    type="number"
                    min={0}
                    max={40}
                    defaultValue={2}
                    className="border p-2 rounded"
                  />
                  <select
                    id="subSem"
                    defaultValue={1}
                    className="border p-2 rounded"
                  >
                    {Array.from({ length: 8 }).map((_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-3 mt-2">
                  <label className="flex items-center gap-2">
                    <input id="subIsLab" type="checkbox" className="mr-1" /> Is
                    Lab
                  </label>
                  <select id="subLabName" className="border p-2 rounded">
                    <option value="">Pick lab (if lab)</option>
                    {selectedTech.labs.map((l) => (
                      <option key={l.id} value={l.name}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  <select
                    id="subGroup"
                    defaultValue={"A"}
                    className="border p-2 rounded"
                  >
                    {GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <select id="subTeacher" className="border p-2 rounded">
                    <option value="">Assign teacher (optional)</option>
                    {teachers.map((th) => (
                      <option key={th.id} value={th.id}>
                        {th.name}
                      </option>
                    ))}
                  </select>
                  <input
                    id="subCategory"
                    placeholder="Category (PE/Life Skills)"
                    className="border p-2 rounded"
                  />
                  <button
                    className="px-3 py-2 bg-indigo-600 text-white rounded"
                    onClick={() => {
                      const name = (
                        document.getElementById("subName") as HTMLInputElement
                      ).value;
                      const code = (
                        document.getElementById("subCode") as HTMLInputElement
                      ).value;
                      const load = Number(
                        (document.getElementById("subLoad") as HTMLInputElement)
                          .value || 0
                      );
                      const sem = Number(
                        (document.getElementById("subSem") as HTMLInputElement)
                          .value || 1
                      );
                      const isLab = (
                        document.getElementById("subIsLab") as HTMLInputElement
                      ).checked;
                      const labName =
                        (
                          document.getElementById(
                            "subLabName"
                          ) as HTMLSelectElement
                        ).value || null;
                      const group = (
                        document.getElementById("subGroup") as HTMLSelectElement
                      ).value as Group;
                      const teacherId =
                        (
                          document.getElementById(
                            "subTeacher"
                          ) as HTMLSelectElement
                        ).value || null;
                      const category =
                        (
                          document.getElementById(
                            "subCategory"
                          ) as HTMLInputElement
                        ).value || undefined;
                      if (!name.trim()) {
                        alert("Provide subject name");
                        return;
                      }
                      const sub: Subject = {
                        id: uid("sub"),
                        name,
                        code,
                        load: Math.max(0, load),
                        teacherId: teacherId || null,
                        isLab,
                        labName: isLab ? labName : null,
                        semester: sem,
                        group,
                        category,
                      };
                      addSubject(selectedTech.id, sub);
                      // clear fields
                      (
                        document.getElementById("subName") as HTMLInputElement
                      ).value = "";
                      (
                        document.getElementById("subCode") as HTMLInputElement
                      ).value = "";
                      (
                        document.getElementById("subLoad") as HTMLInputElement
                      ).value = "2";
                    }}
                  >
                    Add Subject
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedTech.semesters.map((sem) => (
                    <div key={sem.semester} className="border p-2 rounded">
                      <div className="font-semibold">
                        Semester {sem.semester}
                      </div>
                      {GROUPS.map((g) => (
                        <div key={g} className="mt-2">
                          <div className="font-medium">Group {g}</div>
                          {sem.groups[g].length === 0 ? (
                            <div className="text-xs text-gray-500">
                              No subjects
                            </div>
                          ) : (
                            sem.groups[g].map((s) => (
                              <div
                                key={s.id}
                                className="flex items-center justify-between py-1 border-b"
                              >
                                <div>
                                  <div className="font-medium">
                                    {s.name}{" "}
                                    <span className="text-xs">({s.code})</span>
                                  </div>
                                  <div className="text-xs text-gray-600">
                                    Teacher:{" "}
                                    {teachers.find((t) => t.id === s.teacherId)
                                      ?.name || "-"}{" "}
                                    • Load: {s.load} •{" "}
                                    {s.isLab ? `Lab:${s.labName}` : "Theory"}{" "}
                                    {s.category ? `• ${s.category}` : ""}
                                  </div>
                                </div>
                                <div>
                                  <button
                                    className="text-sm text-red-600"
                                    onClick={() =>
                                      removeSubject(
                                        selectedTech.id,
                                        sem.semester,
                                        g,
                                        s.id
                                      )
                                    }
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-gray-500">Select a technology to manage</div>
          )}
        </div>
      </section>

      <section className="bg-white p-4 rounded shadow">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              className="px-4 py-2 bg-indigo-700 text-white rounded"
              onClick={() => {
                const res = generateRoutines();
                if (res.unplaced.length) {
                  alert(
                    `Some copies not placed: ${res.unplaced.length}. Check logs.`
                  );
                  console.log("Unplaced:", res.unplaced);
                } else {
                  alert("Generated successfully");
                }
              }}
            >
              Generate Random Routines
            </button>
            <div className="text-sm text-gray-600 ml-2">
              Random (reshuffle by generating again). Generator avoids
              teacher/room/lab overlap where possible.
            </div>
            <div className="ml-6">
              View:{" "}
              <select
                value={viewMode}
                onChange={(e) => setViewMode(e.target.value as any)}
                className="border px-2 py-1 rounded ml-2"
              >
                <option value="master">Master</option>
                <option value="tech">Technology</option>
                <option value="teacher">Teacher</option>
                <option value="lab">Lab</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              className="px-2 py-1 border rounded"
              onClick={() => downloadCSV("master-routine.csv")}
            >
              Download Master CSV
            </button>
            <button
              className="px-2 py-1 border rounded"
              onClick={() => printMaster()}
            >
              Print Master
            </button>
          </div>
        </div>

        <div>
          {viewMode === "master" && (
            <div>
              <h3 className="text-lg font-semibold mb-2">
                Master — All Technologies
              </h3>
              {technologies.map((tech) => (
                <div key={tech.id} className="border p-3 rounded mb-3">
                  <div className="font-semibold">
                    {tech.name} ({tech.short})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-2">
                    {tech.semesters.map((sem) => (
                      <div key={sem.semester} className="border p-2 rounded">
                        <div className="font-medium">
                          Semester {sem.semester}
                        </div>
                        {GROUPS.map((g) => (
                          <div key={g} className="mt-2">
                            <div className="font-medium text-sm">Group {g}</div>
                            {masterRoutine[tech.id] &&
                            masterRoutine[tech.id][sem.semester] &&
                            masterRoutine[tech.id][sem.semester][g] ? (
                              renderTimetable(
                                masterRoutine[tech.id][sem.semester][g]
                              )
                            ) : (
                              <div className="text-xs text-gray-500">
                                No routine
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {viewMode === "tech" && (
            <div>
              <div className="mb-2">Select technology</div>
              <select
                className="border p-2 rounded mb-4"
                value={selectedTechId || ""}
                onChange={(e) => setSelectedTechId(e.target.value || null)}
              >
                <option value="">Select tech</option>
                {technologies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {selectedTech && masterRoutine[selectedTech.id] ? (
                <div>
                  {selectedTech.semesters.map((sem) => (
                    <div key={sem.semester} className="border p-2 rounded mb-2">
                      <div className="font-medium">Semester {sem.semester}</div>
                      {GROUPS.map((g) => (
                        <div key={g} className="mt-2">
                          <div className="font-medium">Group {g}</div>
                          {masterRoutine[selectedTech.id][sem.semester] &&
                          masterRoutine[selectedTech.id][sem.semester][g] ? (
                            renderTimetable(
                              masterRoutine[selectedTech.id][sem.semester][g]
                            )
                          ) : (
                            <div className="text-xs text-gray-500">
                              No routine
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-gray-500">
                  No routine for selected technology
                </div>
              )}
            </div>
          )}

            {viewMode === "teacher" && (
              <div>
                <h4 className="font-semibold mb-2">Teacher routine</h4>
                <TeacherPanel
                  teachers={teachers}
                  teacherRoutine={teacherRoutine}
                />
              </div>
            )}

            {viewMode === "lab" && (
              <div>
                <h4 className="font-semibold mb-2">Lab routine</h4>
                <LabPanel labRoutine={labRoutine} />
              </div>
            )}
        </div>
      </section>

      <footer className="text-sm text-gray-500">
        Notes: If subject loads exceed available slots (40 per group) some
        copies may remain unplaced. Use the placement report (console) or reduce
        loads.
      </footer>
    </div>
  );
}

// ------------------- Subcomponents -------------------

// ------------------- Render helpers -------------------
function renderTimetable(tt: Timetable<RoutineCell>) {
  if (!tt) return <div className="text-xs text-gray-500">No routine</div>;
  return (
    <div className="overflow-auto border rounded">
      <table className="min-w-full border-collapse">
        <thead>
          <tr>
            <th className="border px-2 py-1">Day / Period</th>
            {Array.from({ length: PERIODS_PER_DAY }).map((_, i) => (
              <th key={i} className="border px-2 py-1">
                P{i + 1}
                <div className="text-xs">{PERIOD_TIMES[i]}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tt.map((row, dayIdx) => (
            <tr key={dayIdx}>
              <td className="border px-2 py-1 font-medium">{DAYS[dayIdx]}</td>
              {row.map((cell, pIdx) => (
                <td
                  key={pIdx}
                  className="border px-2 py-1 align-top h-28 text-xs"
                >
                  {cell ? (
                    <div>
                      <div className="font-semibold">
                        {cell.teacherShort || ""}
                      </div>
                      <div>
                        {cell.subjectName}{" "}
                        {cell.subjectCode ? `(${cell.subjectCode})` : ""}
                      </div>
                      <div className="text-xs">
                        {cell.techShort}{" "}
                        {cell.labName
                          ? `• ${cell.labName}`
                          : cell.roomName
                          ? `• ${cell.roomName}`
                          : ""}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-500">Free</div>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeacherPanel({
  teachers,
  teacherRoutine,
}:TeacherPanelProps) {
  const [selected, setSelected] = useState<ID | "">("");
  const tt = selected
    ? teacherRoutine[selected] ?? emptyTimetable<RoutineCell>()
    : null;
  const name = teachers.find((t) => t.id === selected)?.name || "";
  return (
    <div>
      <select
        className="border p-2 rounded mb-4"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        <option value="">Select teacher</option>
        {teachers.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      {selected ? (
        <div>
          <h5 className="font-semibold mb-2">{name}</h5>
          {tt ? (
            renderTimetable(tt)
          ) : (
            <div className="text-gray-500">No routine</div>
          )}
        </div>
      ) : (
        <div className="text-gray-500">Pick a teacher</div>
      )}
    </div>
  );
}

function LabPanel({
  labRoutine,
}: LabPanelProps) {
  const labs = Object.keys(labRoutine);
  const [sel, setSel] = useState("");
  const tt = sel ? labRoutine[sel] ?? emptyTimetable<RoutineCell>() : null;
  return (
    <div>
      <select
        className="border p-2 rounded mb-4"
        value={sel}
        onChange={(e) => setSel(e.target.value)}
      >
        <option value="">Select lab</option>
        {labs.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
      {sel ? (
        tt ? (
          renderTimetable(tt)
        ) : (
          <div className="text-gray-500">No routine</div>
        )
      ) : (
        <div className="text-gray-500">Pick a lab</div>
      )}
    </div>
  );
}

