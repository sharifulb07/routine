"use client";

import Link from "next/link";
import React, { useEffect, useState, ChangeEvent } from "react";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
const PERIODS_PER_DAY = 8; // 45 minutes each

function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

// Fixed generic type to allow nulls in the grid
function emptyTimetable<T>(): (T | null)[][] {
  return Array.from({ length: DAYS.length }, () =>
    Array(PERIODS_PER_DAY).fill(null)
  );
}

const LOCAL_KEY = "routineAppData_v1";

// ----- Types -----
type Subject = {
  id: string;
  name: string;
  code: string;
  load: number;
  isLab: boolean;
  labName?: string; // made optional
  teacherId: string;
  semester: number;
  remaining?: number; // used during generation
};

type Semester = {
  semester: number;
  subjects: Subject[];
};

type Teacher = {
  id: string;
  name: string;
};

type Classroom = {
  id: string;
  name: string;
};

type Lab = {
  id: string;
  name: string;
};

type Technology = {
  id: string;
  name: string;
  teachers: Teacher[];
  classrooms: Classroom[];
  labs: Lab[];
  semesters: Semester[];
};

type RoutineEntry = {
  techId: string;
  techName: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  teacherId: string | null;
  teacherName: string;
  semester: number;
  isLab: boolean;
  labName: string | null;
};

// A cell is either an entry or null
type TimetableCell = RoutineEntry | null;

// A 2D array of cells
type Timetable = TimetableCell[][];

type FlatRoutineRow = {
  day: string;
  period: string;
  technology: string;
  subject: string;
  subjectCode: string;
  teacher: string;
  room: string;
};

interface RenderTimetableGridProps {
  timetable: Timetable;
  cellRenderer?: (
    cell: TimetableCell,
    dayIdx: number,
    periodIdx: number
  ) => React.ReactNode;
}

// ----- Component -----
export default function Page() {
  // App state
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [selectedTechId, setSelectedTechId] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<
    "master" | "tech" | "teacher" | "lab"
  >("master");

  // UI inputs
  const [newTechName, setNewTechName] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");
  const [newClassroomName, setNewClassroomName] = useState("");
  const [newLabName, setNewLabName] = useState("");

  const [subjectInputs, setSubjectInputs] = useState<Omit<Subject, "id">>({
    name: "",
    code: "",
    load: 2,
    isLab: false,
    labName: "",
    teacherId: "",
    semester: 1,
  });

  // Routine State
  const [masterRoutine, setMasterRoutine] = useState<
    Record<string, Timetable>
  >({});
  const [techRoutines, setTechRoutines] = useState<Record<string, Timetable>>(
    {}
  );
  const [teacherRoutines, setTeacherRoutines] = useState<
    Record<string, Timetable>
  >({});
  const [labRoutines, setLabRoutines] = useState<Record<string, Timetable>>({});

  // ----- Load / Save -----
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(LOCAL_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setTechnologies(parsed.technologies || []);
      } catch {
        console.error("Failed to parse saved data");
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ technologies }));
  }, [technologies]);

  // ----- CRUD Helpers -----
  function initSemesters(): Semester[] {
    return Array.from({ length: 8 }, (_, i) => ({
      semester: i + 1,
      subjects: [],
    }));
  }

  function addTechnology(name: string) {
    if (!name) return;
    if (technologies.length >= 10) {
      alert("Max 10 technologies allowed");
      return;
    }
    const t: Technology = {
      id: uid("tech"),
      name,
      teachers: [],
      classrooms: [],
      labs: [],
      semesters: initSemesters(),
    };
    setTechnologies((prev) => [...prev, t]);
    setNewTechName("");
    setSelectedTechId(t.id);
  }

  function removeTechnology(id: string) {
    setTechnologies((prev) => prev.filter((t) => t.id !== id));
    if (selectedTechId === id) setSelectedTechId(null);
  }

  function addTeacher(techId: string, name: string) {
    if (!name) return;
    setTechnologies((prev) =>
      prev.map((t) =>
        t.id === techId
          ? { ...t, teachers: [...t.teachers, { id: uid("teacher"), name }] }
          : t
      )
    );
    setNewTeacherName("");
  }

  function removeTeacher(techId: string, teacherId: string) {
    setTechnologies((prev) =>
      prev.map((t) => {
        if (t.id !== techId) return t;
        const semesters = t.semesters.map((s) => ({
          ...s,
          subjects: s.subjects.map((sub) =>
            sub.teacherId === teacherId ? { ...sub, teacherId: "" } : sub
          ),
        }));
        return {
          ...t,
          teachers: t.teachers.filter((th) => th.id !== teacherId),
          semesters,
        };
      })
    );
  }

  function addClassroom(techId: string, name: string) {
    if (!name) return;
    setTechnologies((prev) =>
      prev.map((t) =>
        t.id === techId
          ? { ...t, classrooms: [...t.classrooms, { id: uid("room"), name }] }
          : t
      )
    );
    setNewClassroomName("");
  }

  function addLab(techId: string, name: string) {
    if (!name) return;
    setTechnologies((prev) =>
      prev.map((t) =>
        t.id === techId
          ? { ...t, labs: [...t.labs, { id: uid("lab"), name }] }
          : t
      )
    );
    setNewLabName("");
  }

  function addSubjectToSemester(
    techId: string,
    semesterNumber: number,
    subject: Omit<Subject, "id">
  ) {
    setTechnologies((prev) =>
      prev.map((t) => {
        if (t.id !== techId) return t;
        const semesters = t.semesters.map((s) =>
          s.semester === semesterNumber
            ? {
                ...s,
                subjects: [...s.subjects, { id: uid("sub"), ...subject }],
              }
            : s
        );
        return { ...t, semesters };
      })
    );
    setSubjectInputs({
      name: "",
      code: "",
      load: 2,
      isLab: false,
      labName: "",
      teacherId: "",
      semester: 1,
    });
  }

  function removeSubjectFromSemester(
    techId: string,
    semesterNumber: number,
    subjectId: string
  ) {
    setTechnologies((prev) =>
      prev.map((t) => {
        if (t.id !== techId) return t;
        const semesters = t.semesters.map((s) =>
          s.semester === semesterNumber
            ? {
                ...s,
                subjects: s.subjects.filter((sub) => sub.id !== subjectId),
              }
            : s
        );
        return { ...t, semesters };
      })
    );
  }

  // ----- Routine Generation -----
  function generateAllRoutines() {
    const newTechRoutines: Record<string, Timetable> = {};
    const newTeacherRoutines: Record<string, Timetable> = {};
    const newLabRoutines: Record<string, Timetable> = {};
    const master: Record<string, Timetable> = {};

    technologies.forEach((tech) => {
      const tt: Timetable = emptyTimetable<RoutineEntry>();

      // Flatten all subjects for this technology
      const allSubjects: Subject[] = tech.semesters.flatMap((s) =>
        s.subjects.map((sub) => ({ ...sub, semester: s.semester }))
      );
      
      // Add 'remaining' property for calculation
      const loads = allSubjects.map((s) => ({ ...s, remaining: s.load }));

      let subjectIndex = 0;

      for (let day = 0; day < DAYS.length; day++) {
        for (let per = 0; per < PERIODS_PER_DAY; per++) {
          if (loads.length === 0) break;

          for (let attempt = 0; attempt < loads.length; attempt++) {
            const idx = (subjectIndex + attempt) % loads.length;
            const candidate = loads[idx];
            
            // Safety check for remaining
            if (!candidate || (candidate.remaining !== undefined && candidate.remaining <= 0)) {
               continue;
            }

            const teacherId = candidate.teacherId;
            if (teacherId) {
              const teacherTT = newTeacherRoutines[teacherId];
              if (teacherTT && teacherTT[day][per]) continue; // Teacher busy
            }

            const entry: RoutineEntry = {
              techId: tech.id,
              techName: tech.name,
              subjectId: candidate.id,
              subjectName: candidate.name,
              subjectCode: candidate.code,
              teacherId: candidate.teacherId || null,
              teacherName:
                tech.teachers.find((t) => t.id === candidate.teacherId)?.name ||
                "",
              semester: candidate.semester,
              isLab: candidate.isLab,
              labName: candidate.labName || null,
            };

            tt[day][per] = entry;

            // Assign to Teacher Routine
            if (entry.teacherId) {
              if (!newTeacherRoutines[entry.teacherId])
                newTeacherRoutines[entry.teacherId] = emptyTimetable<RoutineEntry>();
              newTeacherRoutines[entry.teacherId][day][per] = entry;
            }

            // Assign to Lab Routine
            if (entry.isLab && entry.labName) {
              if (!newLabRoutines[entry.labName])
                newLabRoutines[entry.labName] = emptyTimetable<RoutineEntry>();
              newLabRoutines[entry.labName][day][per] = entry;
            }

            // Decrement remaining load
            if (candidate.remaining) candidate.remaining -= 1;
            
            // Move round-robin index
            subjectIndex = (idx + 1) % Math.max(1, loads.length);
            break; // Move to next period once filled
          }
        }
      }

      newTechRoutines[tech.id] = tt;
      master[tech.id] = tt;
    });

    setTechRoutines(newTechRoutines);
    setTeacherRoutines(newTeacherRoutines);
    setLabRoutines(newLabRoutines);
    setMasterRoutine(master);
    alert("Routines generated!");
  }

  // --- Export / Import / CSV / PDF helpers ---
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ technologies }, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "routine-app-data.json";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const importJSON = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev: ProgressEvent<FileReader>) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (!parsed.technologies) throw new Error("Invalid file");
        setTechnologies(parsed.technologies);
        alert("Imported successfully");
      } catch (err) {
        alert("Import failed: invalid JSON");
      }
    };
    reader.readAsText(file);
  };

  function routineToFlatArray(
    timetableObj: Record<string, Timetable> | null | undefined,
    techId?: string | null
  ): FlatRoutineRow[] {
    const arr: FlatRoutineRow[] = [];
    if (!timetableObj) return arr;

    if (techId) {
      const tt = timetableObj[techId];
      if (!tt) return arr;

      tt.forEach((row, dayIdx) => {
        row.forEach((cell, pIdx) => {
          if (cell) {
             arr.push({
              day: DAYS[dayIdx],
              period: `P${pIdx + 1}`,
              technology: technologies.find((t) => t.id === techId)?.name || "",
              subject: cell.subjectName || "",
              subjectCode: cell.subjectCode || "",
              teacher: cell.teacherName || "",
              room: cell.labName || "",
            });
          }
        });
      });

      return arr;
    }

    // Master/Teacher/Lab (iterating the object keys)
    Object.keys(timetableObj).forEach((tid) => {
      const tt = timetableObj[tid];
      tt.forEach((row, dayIdx) => {
        row.forEach((cell, pIdx) => {
          if (cell) {
            arr.push({
              day: DAYS[dayIdx],
              period: `P${pIdx + 1}`,
              technology: cell.techName || "",
              subject: cell.subjectName || "",
              subjectCode: cell.subjectCode || "",
              teacher: cell.teacherName || "",
              room: cell.labName || "",
            });
          }
        });
      });
    });

    return arr;
  }

  const routineToCSV = (flatArr: FlatRoutineRow[]): string => {
    let csv = "Day,Period,Technology,Subject,Subject Code,Teacher,Room/Lab\n";

    flatArr.forEach((r) => {
      const row = [
        r.day,
        r.period,
        r.technology,
        r.subject,
        r.subjectCode,
        r.teacher,
        r.room,
      ]
        .map((v) => `"${(v || "").toString().replace(/"/g, '""')}"`)
        .join(",");

      csv += row + "\n";
    });

    return csv;
  };

  const downloadCSV = (filename: string, text: string): void => {
    const blob = new Blob([text], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const downloadPDF = (title: string, htmlContent: string): void => {
    const win = window.open("", "PRINT", "height=600,width=800");
    if (!win) return; // handle popup blocked scenario
    win.document.write(
      `<html><head><title>${title}</title>
      <style>
        table { border-collapse: collapse; width: 100%; }
        td, th { border: 1px solid #ccc; padding: 6px; font-size: 12px; }
      </style>
      </head><body>`
    );
    win.document.write(htmlContent);
    win.document.write("</body></html>");
    win.document.close();
    win.focus();
    win.print();
    win.close();
  };

  // --- Render helpers ---

  function renderTimetableGrid({
    timetable,
    cellRenderer,
  }: RenderTimetableGridProps) {
    return (
      <div className="overflow-auto border rounded shadow-sm">
        <table className="min-w-full table-auto border-collapse">
          <thead>
            <tr>
              <th className="border px-2 py-1">Day / Period</th>
              {Array.from({ length: PERIODS_PER_DAY }).map((_, i) => (
                <th key={i} className="border px-2 py-1">
                  P{i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timetable.map((row, dayIdx) => (
              <tr key={dayIdx}>
                <td className="border px-2 py-1 font-medium">{DAYS[dayIdx]}</td>
                {row.map((cell, pIdx) => (
                  <td key={pIdx} className="border px-2 py-1 align-top h-24">
                    {cellRenderer
                      ? cellRenderer(cell, dayIdx, pIdx)
                      : JSON.stringify(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  function renderMasterSheet() {
    const techIds = technologies.map((t) => t.id);
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">
          Master Routine (all technologies)
        </h3>
        <div className="overflow-auto border rounded">
          <table className="border-collapse min-w-full">
            <thead>
              <tr>
                <th className="border px-2 py-1">Day</th>
                {techIds.map((tid) => (
                  <th key={tid} className="border px-2 py-1 text-center">
                    {(technologies.find((x) => x.id === tid) || {}).name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day, dayIdx) => (
                <tr key={dayIdx}>
                  <td className="border px-2 py-1 font-medium">{day}</td>
                  {techIds.map((tid) => (
                    <td key={tid} className="border px-2 py-1 align-top">
                      <div className="grid grid-cols-4 gap-1">
                        {Array.from({ length: PERIODS_PER_DAY }).map(
                          (_, pIdx) => {
                            const cell = masterRoutine[tid]
                              ? masterRoutine[tid][dayIdx][pIdx]
                              : null;
                            return (
                              <div
                                key={pIdx}
                                className="text-xs border p-1 rounded"
                              >
                                <div className="font-semibold">P{pIdx + 1}</div>
                                {cell ? (
                                  <div className="truncate text-[11px]">
                                    <div>
                                      {cell.subjectName} ({cell.subjectCode})
                                    </div>
                                    <div className="text-[10px]">
                                      {cell.teacherName}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-gray-500">
                                    Free
                                  </div>
                                )}
                              </div>
                            );
                          }
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  function renderTechRoutine(techId: string) {
    const tt = techRoutines[techId] || emptyTimetable<RoutineEntry>();
    const tech = technologies.find((t) => t.id === techId) || { name: "Unknown" };
    
    return (
      <div>
        <h3 className="text-lg font-semibold">Routine — {tech.name}</h3>
        {renderTimetableGrid({
          timetable: tt, 
          cellRenderer: (cell) =>
          cell ? (
            <div>
              <div className="font-semibold">{cell.subjectName}</div>
              <div className="text-xs">{cell.subjectCode}</div>
              <div className="text-xs">{cell.teacherName}</div>
              <div className="text-xs italic">Sem {cell.semester}</div>
              {cell.isLab && (
                <div className="text-xs italic">Lab: {cell.labName}</div>
              )}
            </div>
          ) : (
            <div className="text-gray-500">Free</div>
          )
        })}
        <div className="mt-2 flex gap-2">
          <button
            className="px-3 py-1 border rounded"
            onClick={() => {
              const flat = routineToFlatArray({ [techId]: tt }, techId);
              downloadCSV(
                `${tech.name || "tech"}-routine.csv`,
                routineToCSV(flat)
              );
            }}
          >
            Download CSV
          </button>
          <button
            className="px-3 py-1 border rounded"
            onClick={() => {
              const flat = routineToFlatArray({ [techId]: tt }, techId);
              const html = renderSimpleTableHTML(flat, `${tech.name} Routine`);
              downloadPDF(`${tech.name} Routine`, html);
            }}
          >
            Download PDF
          </button>
        </div>
      </div>
    );
  }

  function renderSimpleTableHTML(flatArr: FlatRoutineRow[], title: string) {
    let html = `<h2>${title}</h2><table><thead><tr><th>Day</th><th>Period</th><th>Technology</th><th>Subject</th><th>Code</th><th>Teacher</th><th>Room/Lab</th></tr></thead><tbody>`;
    flatArr.forEach((r) => {
      html += `<tr><td>${r.day}</td><td>${r.period}</td><td>${r.technology}</td><td>${r.subject}</td><td>${r.subjectCode}</td><td>${r.teacher}</td><td>${r.room}</td></tr>`;
    });
    html += "</tbody></table>";
    return html;
  }

  // --- UI ---
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header className="flex items-center justify-between">
        <div className="flex gap-5">
<a href={'../public/profile.jpg'}  />
        <h1 className="text-2xl font-bold">Routine App of Khulna Polytechnic Institute (Sharif) </h1>
        </div>

        <div className="text-sm text-gray-600">
          Periods: {PERIODS_PER_DAY} x Days: {DAYS.length} (45 min each)
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="col-span-1 bg-white p-4 rounded shadow">
          <h2 className="font-semibold mb-2">Technologies</h2>
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                value={newTechName}
                onChange={(e) => setNewTechName(e.target.value)}
                placeholder="Technology name"
                className="flex-1 border p-2 rounded"
              />
              <button
                className="px-3 py-2 bg-blue-600 text-white rounded"
                onClick={() => addTechnology(newTechName)}
              >
                Add
              </button>
            </div>

            <div className="space-y-1 max-h-64 overflow-auto">
              {technologies.map((t) => (
                <div
                  key={t.id}
                  className={`p-2 border rounded flex items-center justify-between ${
                    selectedTechId === t.id ? "ring-2 ring-indigo-300" : ""
                  }`}
                >
                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-xs text-gray-600">
                      Teachers: {t.teachers.length} &middot; Subjects:{" "}
                      {t.semesters.reduce((a, b) => a + b.subjects.length, 0)}{" "}
                      &middot; Labs: {t.labs.length} &middot; Rooms:{" "}
                      {t.classrooms.length}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      className="px-2 py-1 text-sm border rounded"
                      onClick={() => setSelectedTechId(t.id)}
                    >
                      Select
                    </button>
                    <button
                      className="px-2 py-1 text-sm text-red-600 border rounded"
                      onClick={() => removeTechnology(t.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              {technologies.length === 0 && (
                <div className="text-sm text-gray-500">
                  No technologies yet. Add one above.
                </div>
              )}
            </div>

            <div className="mt-3 border-t pt-2 flex flex-col gap-2">
              <button className="px-3 py-2 border rounded" onClick={exportJSON}>
                Export all (JSON)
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
        </div>

        <div className="col-span-1 lg:col-span-2 bg-white p-4 rounded shadow">
          <h2 className="font-semibold">
            Selected Technology:{" "}
            {(technologies.find((x) => x.id === selectedTechId) || {}).name ||
              "—"}
          </h2>

          {selectedTechId ? (
            <div className="mt-3 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border p-3 rounded">
                  <h3 className="font-medium mb-2">Teachers</h3>
                  <div className="flex gap-2 mb-2">
                    <input
                      value={newTeacherName}
                      onChange={(e) => setNewTeacherName(e.target.value)}
                      placeholder="Teacher name"
                      className="flex-1 border p-2 rounded"
                    />
                    <button
                      className="px-3 py-2 bg-green-600 text-white rounded"
                      onClick={() => addTeacher(selectedTechId, newTeacherName)}
                    >
                      Add
                    </button>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-auto">
                    {(
                      technologies.find((t) => t.id === selectedTechId) || {}
                    )?.teachers?.map((th) => (
                      <div
                        key={th.id}
                        className="flex items-center justify-between p-2 border rounded"
                      >
                        <div>{th.name}</div>
                        <div className="flex gap-2">
                          <button
                            className="px-2 py-1 text-sm border rounded"
                            onClick={() => removeTeacher(selectedTechId, th.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border p-3 rounded">
                  <h3 className="font-medium mb-2">Classrooms & Labs</h3>
                  <div className="flex gap-2 mb-2">
                    <input
                      value={newClassroomName}
                      onChange={(e) => setNewClassroomName(e.target.value)}
                      placeholder="Class room name"
                      className="flex-1 border p-2 rounded"
                    />
                    <button
                      className="px-3 py-2 bg-emerald-600 text-white rounded"
                      onClick={() =>
                        addClassroom(selectedTechId, newClassroomName)
                      }
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex gap-2 mb-2">
                    <input
                      value={newLabName}
                      onChange={(e) => setNewLabName(e.target.value)}
                      placeholder="Lab name"
                      className="flex-1 border p-2 rounded"
                    />
                    <button
                      className="px-3 py-2 bg-amber-600 text-white rounded"
                      onClick={() => addLab(selectedTechId, newLabName)}
                    >
                      Add
                    </button>
                  </div>

                  <div className="text-xs text-gray-600">
                    Classrooms:{" "}
                    {(
                      technologies.find((t) => t.id === selectedTechId) || {}
                    )?.classrooms?.map((r) => r.name)
                      .join(", ") || "-"}
                  </div>
                  <div className="text-xs text-gray-600">
                    Labs:{" "}
                    {(
                      technologies.find((t) => t.id === selectedTechId) || {}
                    )?.labs?.map((r) => r.name)
                      .join(", ") || "-"}
                  </div>
                </div>
              </div>

              <div className="border p-3 rounded">
                <h3 className="font-medium mb-2">Semester Subjects (1–8)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-2">
                  <input
                    value={subjectInputs.name}
                    onChange={(e) =>
                      setSubjectInputs((si) => ({
                        ...si,
                        name: e.target.value,
                      }))
                    }
                    placeholder="Subject name"
                    className="border p-2 rounded"
                  />
                  <input
                    value={subjectInputs.code}
                    onChange={(e) =>
                      setSubjectInputs((si) => ({
                        ...si,
                        code: e.target.value,
                      }))
                    }
                    placeholder="Subject code"
                    className="border p-2 rounded"
                  />
                  <input
                    type="number"
                    value={subjectInputs.load}
                    onChange={(e) =>
                      setSubjectInputs((si) => ({
                        ...si,
                        load: Number(e.target.value),
                      }))
                    }
                    min={0}
                    max={40}
                    className="border p-2 rounded"
                  />
                </div>
                <div className="flex items-center gap-3 mb-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={subjectInputs.isLab}
                      onChange={(e) =>
                        setSubjectInputs((si) => ({
                          ...si,
                          isLab: e.target.checked,
                        }))
                      }
                    />{" "}
                    Is Lab
                  </label>
                  {subjectInputs.isLab && (
                    <input
                      value={subjectInputs.labName}
                      onChange={(e) =>
                        setSubjectInputs((si) => ({
                          ...si,
                          labName: e.target.value,
                        }))
                      }
                      placeholder="Lab name"
                      className="border p-2 rounded"
                    />
                  )}
                  <select
                    value={subjectInputs.semester}
                    onChange={(e) =>
                      setSubjectInputs((si) => ({
                        ...si,
                        semester: Number(e.target.value),
                      }))
                    }
                    className="border p-2 rounded"
                  >
                    {Array.from({ length: 8 }).map((_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                  <select
                    value={subjectInputs.teacherId || ""}
                    onChange={(e) =>
                      setSubjectInputs((si) => ({
                        ...si,
                        teacherId: e.target.value,
                      }))
                    }
                    className="border p-2 rounded"
                  >
                    <option value="">Assign teacher (optional)</option>
                    {(
                      technologies.find((t) => t.id === selectedTechId) || {}
                    )?.teachers?.map((th) => (
                      <option key={th.id} value={th.id}>
                        {th.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    className="px-3 py-2 bg-indigo-600 text-white rounded"
                    onClick={() => {
                      if (!subjectInputs.name) {
                        alert("Provide subject name");
                        return;
                      }
                      // addSubjectToSemester(
                      //   selectedTechId,
                      //   subjectInputs.semester,
                      //   {
                      //     name: subjectInputs.name,
                      //     code: subjectInputs.code,
                      //     load: subjectInputs.load,
                      //     isLab: subjectInputs.isLab,
                      //     labName: subjectInputs.labName,
                      //     teacherId: subjectInputs.teacherId,
                      //   }
                      // );

                      addSubjectToSemester(
                        selectedTechId,
                        subjectInputs.semester, // probably already your semester number
                        {
                          name: subjectInputs.name,
                          code: subjectInputs.code,
                          load: subjectInputs.load,
                          isLab: subjectInputs.isLab,
                          labName: subjectInputs.labName,
                          teacherId: subjectInputs.teacherId,
                          semester: subjectInputs.semester, // <-- add this
                        }
                      );
                      



                    }}
                  >
                    Add Subject
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(
                    technologies.find((t) => t.id === selectedTechId) || {}
                  )?.semesters?.map((sem) => (
                    <div key={sem.semester} className="border p-2 rounded">
                      <div className="font-semibold">
                        Semester {sem.semester} — Subjects:{" "}
                        {sem.subjects.length}
                      </div>
                      <div className="text-xs mt-2">
                        {sem.subjects.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between border-b py-1"
                          >
                            <div>
                              <div className="font-medium text-sm">
                                {s.name}{" "}
                                <span className="text-xs">({s.code})</span>
                              </div>
                              <div className="text-xs text-gray-600">
                                Teacher:{" "}
                                {(
                                  technologies.find(
                                    (t) => t.id === selectedTechId
                                  ) || {}
                                )?.teachers?.find((th) => th.id === s.teacherId)
                                  ?.name || "-"}{" "}
                                &middot; Load: {s.load} &middot;{" "}
                                {s.isLab ? `Lab:${s.labName}` : "Theory"}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button
                                className="text-sm text-red-600"
                                onClick={() =>
                                  removeSubjectFromSemester(
                                    selectedTechId,
                                    sem.semester,
                                    s.id
                                  )
                                }
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                        {sem.subjects.length === 0 && (
                          <div className="text-gray-500 text-sm">
                            No subjects
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-gray-500 mt-4">
              Select a technology to manage its teachers, semester subjects,
              labs and classrooms.
            </div>
          )}
        </div>
      </section>

      <section className="bg-white p-4 rounded shadow">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              className="px-4 py-2 bg-indigo-700 text-white rounded"
              onClick={generateAllRoutines}
            >
              Generate Routine(s)
            </button>
            <div className="text-sm text-gray-600">Switch view:</div>
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as "master" | "tech" | "teacher" | "lab")}
              className="border px-2 py-1 rounded"
            >
              <option value="master">Master (All Technologies)</option>
              <option value="tech">Technology</option>
              <option value="teacher">Teacher</option>
              <option value="lab">Lab</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-sm text-gray-600">Export:</div>
            <button
              className="px-2 py-1 border rounded"
              onClick={() => {
                const flat = routineToFlatArray(masterRoutine);
                downloadCSV("master-routine.csv", routineToCSV(flat));
              }}
            >
              CSV
            </button>
            <button
              className="px-2 py-1 border rounded"
              onClick={() => {
                const flat = routineToFlatArray(masterRoutine);
                const html = renderSimpleTableHTML(flat, "Master Routine");
                downloadPDF("Master Routine", html);
              }}
            >
              PDF
            </button>
          </div>
        </div>

        <div>
          {viewMode === "master" && renderMasterSheet()}

          {viewMode === "tech" && (
            <div>
              <div className="mb-2">Choose technology:</div>
              <select
                className="border p-2 rounded mb-4"
                value={selectedTechId || ""}
                onChange={(e) => setSelectedTechId(e.target.value)}
              >
                <option value="">Select tech</option>
                {technologies.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {selectedTechId ? (
                renderTechRoutine(selectedTechId)
              ) : (
                <div className="text-gray-500">
                  Pick a technology to view its routine.
                </div>
              )}
            </div>
          )}

          {viewMode === "teacher" && (
             <TeacherRoutineRenderer
                teacherRoutines={teacherRoutines}
                technologies={technologies}
              />
          )}

          {viewMode === "lab" && (
             <LabRoutineRenderer labRoutines={labRoutines} />
          )}
        </div>
      </section>

      <footer className="text-sm text-gray-500">
        Tip: Each period is 45 minutes. The generator uses a simple round-robin
        allocation to fill periods with subject loads you provide. You can
        refine teacher assignments and subject loads for better distribution.
      </footer>
    </div>
  );
}

// ----- Helper Components -----

interface TeacherRoutineRendererProps {
  teacherRoutines: Record<string, Timetable>;
  technologies: Technology[];
}

function TeacherRoutineRenderer({ teacherRoutines, technologies }: TeacherRoutineRendererProps) {
  const [selected, setSelected] = useState("");
  
  function handleChange(e: ChangeEvent<HTMLSelectElement>) {
    setSelected(e.target.value);
  }

  const tt = teacherRoutines[selected] || emptyTimetable<RoutineEntry>();
  const teacherName =
    technologies.flatMap((t) => t.teachers).find((x) => x?.id === selected)
      ?.name || "";

  return (
    <div>
      <div className="mb-2">Choose teacher:</div>
      <select
        className="border p-2 rounded mb-4"
        value={selected}
        onChange={handleChange}
      >
        <option value="">Select teacher</option>
        {technologies
          .flatMap((t) => t.teachers)
          .map((th) => (
            <option key={th.id} value={th.id}>
              {th.name}
            </option>
          ))}
      </select>
      {selected ? (
        <div>
          <h4 className="font-semibold mb-2">Teacher: {teacherName}</h4>
          <div className="overflow-auto border rounded">
            <table className="min-w-full table-auto border-collapse">
              <thead>
                <tr>
                  <th className="border px-2 py-1">Day / Period</th>
                  {Array.from({ length: PERIODS_PER_DAY }).map((_, i) => (
                    <th key={i} className="border px-2 py-1">
                      P{i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tt.map((row, dayIdx) => (
                  <tr key={dayIdx}>
                    <td className="border px-2 py-1 font-medium">
                      {DAYS[dayIdx]}
                    </td>
                    {row.map((cell, pIdx) => (
                      <td
                        key={pIdx}
                        className="border px-2 py-1 align-top h-24"
                      >
                        {cell ? (
                          <div>
                            <div className="font-semibold">
                              {cell.subjectName}
                            </div>
                            <div className="text-xs">{cell.subjectCode}</div>
                            <div className="text-xs">Tech: {cell.techName}</div>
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
        </div>
      ) : (
        <div className="text-gray-500">
          Pick a teacher to view their routine.
        </div>
      )}
    </div>
  );
}

interface LabRoutineRendererProps {
  labRoutines: Record<string, Timetable>;
}

function LabRoutineRenderer({ labRoutines }: LabRoutineRendererProps) {
  const [selected, setSelected] = useState("");
  
  function handleChange(e: ChangeEvent<HTMLSelectElement>) {
    setSelected(e.target.value);
  }
  
  const tt = labRoutines[selected] || emptyTimetable<RoutineEntry>();
  
  return (
    <div>
      <div className="mb-2">Choose lab:</div>
      <select
        className="border p-2 rounded mb-4"
        value={selected}
        onChange={handleChange}
      >
        <option value="">Select lab</option>
        {Object.keys(labRoutines).map((lab) => (
          <option key={lab} value={lab}>
            {lab}
          </option>
        ))}
      </select>
      {selected ? (
        <div>
          <h4 className="font-semibold mb-2">Lab: {selected}</h4>
          <div className="overflow-auto border rounded">
            <table className="min-w-full table-auto border-collapse">
              <thead>
                <tr>
                  <th className="border px-2 py-1">Day / Period</th>
                  {Array.from({ length: PERIODS_PER_DAY }).map((_, i) => (
                    <th key={i} className="border px-2 py-1">
                      P{i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tt.map((row, dayIdx) => (
                  <tr key={dayIdx}>
                    <td className="border px-2 py-1 font-medium">
                      {DAYS[dayIdx]}
                    </td>
                    {row.map((cell, pIdx) => (
                      <td
                        key={pIdx}
                        className="border px-2 py-1 align-top h-24"
                      >
                        {cell ? (
                          <div>
                            <div className="font-semibold">
                              {cell.subjectName}
                            </div>
                            <div className="text-xs">{cell.subjectCode}</div>
                            <div className="text-xs">{cell.teacherName}</div>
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
        </div>
      ) : (
        <div className="text-gray-500">Pick a lab to view its routine.</div>
      )}
    </div>
  );
}