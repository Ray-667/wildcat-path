import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/*
  Wildcat Path — testable single-file prototype

  Current design choices:
  - All courses are coded locally, not stored in a database.
  - The AI recommendation system is local/semantic-style scoring, not a public API tab.
  - Schedules and GPA are connected: when a course is scheduled, it appears in the planned GPA for that grade.
  - Students enter graduation year, not grade. Current grade is estimated from date + graduation year.
  - Class of 2030+ automatically gets 9th Grade Health & Wellness locked into freshman year.
  - Classes of 2026–2029 do NOT have 9th Grade Health & Wellness forced into freshman year.
  - Class of 2028+ needs Personal Finance and 8.5 electives.
  - Classes of 2026–2027 do not need Personal Finance and need 9.0 electives.
  - PE requirement is 1.0.
  - Periods 1–8 are selectable as clickable buttons.
  - Logic checks prevent duplicate courses in the same year, impossible period conflicts, and too many scheduled classes.
  - Courses can be placed outside their usual grade range only when the student confirms prerequisites/counselor approval.
  - Summer school can be added between years. It does not affect GPA, but it can satisfy prerequisites.
  - Online classes are placed in a separate online box and do not use a class period.
  - AP science labs require both a main class period and an A/B lab period.
*/

const TODAY = new Date();
const SCHEDULE_PERIODS = [1, 2, 3, 5, 6, 7, 8];
const FLEX_PERIOD = 4;
const GRADES = [9, 10, 11, 12];
const LEVELS = ["AP", "IB", "DE", "H", "CP", "ST", "UW"];
const TERMS = ["Full Year", "Semester 1", "Semester 2"];
const DELIVERY_MODES = ["In Person", "Online"];
const SUMMER_TERMS = ["Summer after 9th", "Summer after 10th", "Summer after 11th"];
const INPUT = "w-full rounded-xl border border-red-100 bg-white px-3 py-2 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-100";

function course(code, name, department, grades, level, length, credits, format, tags, options = {}) {
  return {
    code,
    name,
    department,
    grades,
    level,
    length,
    credits,
    format,
    tags,
    prerequisites: options.prerequisites || "None listed",
    notes: options.notes || "",
    lab: options.lab || false,
    repeatable: options.repeatable || false,
    locked: options.locked || false,
    countsAs: options.countsAs || null,
    realWorldPriority: options.realWorldPriority || 50,
    weighted: !["ST", "UW", "N/A"].includes(level),
    workload: options.workload || (level === "AP" || level === "IB" || level === "DE" ? 5 : level === "H" ? 4 : level === "CP" ? 3 : 2),
  };
}

const CORE_COURSES = [
  course("12999", "9th Grade Health & Wellness", "Health & Physical Education", [9], "ST", "Year", 1.0, "In Person", ["health", "pe", "graduation", "wellness", "required"], { locked: true, countsAs: { Health: 0.5, "Physical Education": 0.5 }, notes: "Required for 9th graders beginning with the Class of 2030. Counts as 0.5 Health and 0.5 PE.", realWorldPriority: 100 }),
  course("01001", "H English 9", "English", [9], "H", "Year", 1.0, "In Person", ["english", "writing", "literature", "honors"], { prerequisites: "Language Arts 8", realWorldPriority: 80 }),
  course("01002", "CP English 9", "English", [9], "CP", "Year", 1.0, "In Person", ["english", "writing", "literature"], { prerequisites: "Language Arts 8", realWorldPriority: 75 }),
  course("01011", "H English 10", "English", [10], "H", "Year", 1.0, "In Person", ["english", "writing", "american literature", "honors"], { prerequisites: "CP or H English 9", realWorldPriority: 80 }),
  course("01012", "CP English 10", "English", [10], "CP", "Year", 1.0, "In Person", ["english", "writing", "literature"], { prerequisites: "CP or H English 9", realWorldPriority: 75 }),
  course("01100", "AP English Language & Composition", "English", [11], "AP", "Year", 1.0, "In Person", ["english", "writing", "rhetoric", "ap", "college"], { prerequisites: "H English 10", realWorldPriority: 88 }),
  course("01101", "H English 11", "English", [11], "H", "Year", 1.0, "In Person", ["english", "writing", "literature", "honors"], { prerequisites: "CP or H English 10", realWorldPriority: 78 }),
  course("01132", "English for Professional Communications 1", "English", [11, 12], "CP", "Year", 1.0, "In Person", ["communication", "career", "writing", "professional"], { prerequisites: "CP/H English 10 or AP English Language", realWorldPriority: 72 }),
  course("01133", "English for Professional Communications 2", "English", [11, 12], "CP", "Year", 1.0, "In Person", ["communication", "career", "writing", "professional"], { prerequisites: "CP/H English 10 or AP English Language", realWorldPriority: 72 }),
  course("01200", "AP English Literature & Composition", "English", [12], "AP", "Year", 1.0, "In Person", ["english", "literature", "ap", "writing", "college"], { prerequisites: "H English 11 or AP English 11", realWorldPriority: 84 }),
  course("01201", "H English 12", "English", [12], "H", "Year", 1.0, "In Person", ["english", "writing", "literature", "honors"], { prerequisites: "CP or H English 11", realWorldPriority: 78 }),
  course("01202", "CP English 12", "English", [12], "CP", "Year", 1.0, "In Person", ["english", "writing", "literature"], { prerequisites: "CP or H English 11", realWorldPriority: 74 }),
  course("01415", "Drama & Theater", "English", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["drama", "theater", "performance", "english"], { realWorldPriority: 45 }),
  course("01525", "Public Speaking", "English", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["speaking", "communication", "presentation"], { realWorldPriority: 55 }),

  course("02115", "Algebra 1", "Mathematics", [9, 10], "CP", "Year", 1.0, "In Person", ["math", "algebra", "keystone"], { realWorldPriority: 90 }),
  course("02222", "CP Geometry", "Mathematics", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["math", "geometry"], { prerequisites: "Algebra 1", realWorldPriority: 82 }),
  course("02111", "H Geometry", "Mathematics", [9, 10, 11], "H", "Year", 1.0, "In Person", ["math", "geometry", "honors", "stem"], { prerequisites: "Algebra 1", realWorldPriority: 88 }),
  course("02312", "CP Algebra 2", "Mathematics", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["math", "algebra", "stem"], { prerequisites: "Algebra 1 or Geometry", realWorldPriority: 88 }),
  course("02311", "H Algebra 2", "Mathematics", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["math", "algebra", "honors", "stem", "engineering"], { prerequisites: "Algebra 1 or H Geometry and Keystone score", realWorldPriority: 93 }),
  course("02412", "CP Financial Algebra", "Mathematics", [11, 12], "CP", "Year", 1.0, "In Person", ["math", "finance", "personal finance", "consumer math"], { prerequisites: "CP Algebra 2 or CP Algebra 3/Trig", realWorldPriority: 72 }),
  course("02432", "CP Algebra 3 & Trigonometry", "Mathematics", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["math", "trigonometry", "algebra", "stem"], { prerequisites: "CP Algebra 2", realWorldPriority: 78 }),
  course("02541", "H Precalculus", "Mathematics", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["math", "precalculus", "honors", "stem", "engineering"], { prerequisites: "H Algebra 2", realWorldPriority: 94 }),
  course("02552", "CP Precalculus", "Mathematics", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["math", "precalculus", "stem"], { prerequisites: "CP Algebra 2 or CP Algebra 3/Trig", realWorldPriority: 88 }),
  course("02510", "AP Calculus AB", "Mathematics", [9, 10, 11, 12], "AP", "Year", 1.0, "In Person", ["math", "calculus", "engineering", "aerospace", "physics", "stem"], { prerequisites: "CP/H Precalculus or H Calculus", realWorldPriority: 98 }),
  course("02520", "AP Calculus BC", "Mathematics", [9, 10, 11, 12], "AP", "Year", 1.0, "In Person", ["math", "calculus", "engineering", "aerospace", "physics", "stem"], { prerequisites: "AP Calculus AB or H Calculus with AP score condition", realWorldPriority: 99 }),
  course("02610", "AP Statistics", "Mathematics", [11, 12], "AP", "Year", 1.0, "In Person", ["math", "statistics", "data", "research", "business", "science"], { prerequisites: "CP/H Precalculus or H Calculus", realWorldPriority: 84 }),
  course("02763", "Foundations of Programming (Python)", "Mathematics", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["python", "programming", "computer science", "engineering", "ai", "software"], { realWorldPriority: 92 }),
  course("02730", "AP Computer Science A", "Mathematics", [10, 11, 12], "AP", "Year", 1.0, "In Person", ["computer science", "java", "programming", "engineering", "software", "ai", "stem"], { prerequisites: "Algebra 2 and Foundations of Programming or district exam", realWorldPriority: 95 }),
  course("02740", "AP Computer Science Principles", "Mathematics", [10, 11, 12], "AP", "Year", 1.0, "In Person", ["computer science", "programming", "cybersecurity", "data", "technology"], { prerequisites: "Algebra 2 and one high school science", realWorldPriority: 88 }),
  course("02753", "Game Design", "Mathematics", [9, 10, 11, 12], "ST", "Year", 1.0, "In Person", ["game design", "javascript", "programming", "computer science"], { prerequisites: "Algebra I and Foundations of Programming or district exam", realWorldPriority: 68 }),

  course("04211", "H Earth Science", "Science", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["earth science", "science", "environment", "honors"], { realWorldPriority: 80 }),
  course("04222", "CP Earth Science", "Science", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["earth science", "science", "environment"], { realWorldPriority: 76 }),
  course("04321", "H Biology", "Science", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["biology", "medicine", "life science", "honors"], { realWorldPriority: 86 }),
  course("04332", "CP Biology", "Science", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["biology", "medicine", "life science"], { realWorldPriority: 82 }),
  course("04431", "H Chemistry", "Science", [10, 11, 12], "H", "Year", 1.0, "In Person", ["chemistry", "engineering", "medicine", "science", "honors"], { prerequisites: "CP/H Biology and H Algebra 2 or Calculus", realWorldPriority: 92 }),
  course("04442", "CP Chemistry", "Science", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["chemistry", "science", "stem"], { prerequisites: "Algebra 2 or Algebra 3 and CP Biology or Physical Science", realWorldPriority: 86 }),
  course("04410", "AP Chemistry", "Science", [11, 12], "AP", "Year", 1.25, "In Person + Lab", ["chemistry", "ap", "medicine", "engineering", "science", "lab"], { prerequisites: "CP/H Chemistry and Precalculus", lab: true, realWorldPriority: 93 }),
  course("04741", "H Physics", "Science", [11, 12], "H", "Year", 1.0, "In Person", ["physics", "engineering", "aerospace", "honors", "science"], { prerequisites: "CP/H Chemistry and Precalculus", realWorldPriority: 94 }),
  course("04730", "AP Physics 1", "Science", [11, 12], "AP", "Year", 1.25, "In Person + Lab", ["physics", "ap", "engineering", "aerospace", "science", "lab"], { prerequisites: "CP/H Chemistry and Precalculus", lab: true, realWorldPriority: 95 }),
  course("04745", "AP Physics C: Mechanics", "Science", [11, 12], "AP", "Year", 1.25, "In Person + Lab", ["physics", "calculus", "mechanics", "engineering", "aerospace", "lab"], { prerequisites: "Chemistry and Calculus concurrent/completed", lab: true, realWorldPriority: 100 }),
  course("04750", "AP Physics C: Electricity & Magnetism", "Science", [11, 12], "AP", "Year", 1.25, "In Person + Lab", ["physics", "electricity", "magnetism", "engineering", "lab"], { prerequisites: "AP Physics 1 or AP Physics C: Mechanics; Calculus", lab: true, realWorldPriority: 96 }),
  course("04310", "AP Biology", "Science", [11, 12], "AP", "Year", 1.25, "In Person + Lab", ["biology", "ap", "medicine", "life science", "lab"], { prerequisites: "Biology and CP/H Chemistry", lab: true, realWorldPriority: 90 }),
  course("04850", "AP Environmental Science", "Science", [11, 12], "AP", "Year", 1.25, "Hybrid + Lab", ["environment", "ap", "ecology", "science", "lab"], { prerequisites: "Chemistry/Earth Science and Biology", lab: true, realWorldPriority: 80 }),
  course("04841", "Human Anatomy & Physiology", "Science", [11, 12], "H", "Year", 1.0, "In Person", ["anatomy", "medicine", "biology", "health"], { prerequisites: "Biology and Chemistry or Physical Science", realWorldPriority: 90 }),
  course("04731", "Genetics", "Science", [10, 11, 12], "DE", "Year", 1.0, "In Person", ["genetics", "biology", "medicine", "research", "science"], { prerequisites: "CP/H Biology", realWorldPriority: 88 }),
  course("04351", "H Biotechnology", "Science", [10, 11, 12], "H", "Year", 1.0, "In Person", ["biotechnology", "biology", "medicine", "research"], { prerequisites: "CP/H Biology", realWorldPriority: 86 }),
  course("04812", "Astronomy", "Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["astronomy", "space", "science", "aerospace"], { realWorldPriority: 62 }),
  course("04863", "Advanced Astronomy", "Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["astronomy", "space", "physics", "aerospace"], { prerequisites: "Algebra 2 concurrent/completed", realWorldPriority: 70 }),
  course("04873", "Forensics", "Science", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["forensics", "crime", "science"], { prerequisites: "Biology and Geometry concurrent/completed", realWorldPriority: 60 }),

  course("03110", "AP World History", "Social Studies", [9], "AP", "Year", 1.0, "In Person", ["history", "ap", "world", "global"], { prerequisites: "8th grade Honors Social Studies", realWorldPriority: 82 }),
  course("03111", "H Western Civilization", "Social Studies", [9], "H", "Year", 1.0, "In Person", ["history", "western civilization", "honors"], { realWorldPriority: 76 }),
  course("03122", "CP Western Civilization", "Social Studies", [9], "CP", "Year", 1.0, "In Person", ["history", "western civilization"], { realWorldPriority: 72 }),
  course("03200", "AP United States History", "Social Studies", [10, 11, 12], "AP", "Year", 1.0, "In Person", ["history", "apush", "ap", "american history"], { prerequisites: "CP/H/AP Social Studies", realWorldPriority: 84 }),
  course("03211", "H 20th Century American History", "Social Studies", [10], "H", "Year", 1.0, "In Person", ["history", "american history", "honors"], { realWorldPriority: 76 }),
  course("03222", "CP 20th Century American History", "Social Studies", [10], "CP", "Year", 1.0, "In Person", ["history", "american history"], { realWorldPriority: 72 }),
  course("03311", "H US Government & Economics", "Social Studies", [11], "H", "Year", 1.0, "In Person", ["government", "economics", "civics", "honors"], { realWorldPriority: 78 }),
  course("03322", "CP US Government & Economics", "Social Studies", [11], "CP", "Year", 1.0, "In Person", ["government", "economics", "civics"], { realWorldPriority: 74 }),
  course("03410", "AP Government & Politics: United States", "Social Studies", [11, 12], "AP", "Year", 1.0, "In Person", ["government", "politics", "law", "ap"], { realWorldPriority: 80 }),
  course("03530", "AP Micro & Macro Economics", "Social Studies", [11, 12], "AP", "Year", 1.0, "In Person", ["economics", "business", "finance", "ap"], { realWorldPriority: 82 }),
  course("03610", "AP Psychology", "Social Studies", [11, 12], "AP", "Year", 1.0, "In Person", ["psychology", "medicine", "social science", "ap"], { prerequisites: "CP/H Biology and CP/H Social Studies; Psychology recommended", realWorldPriority: 78 }),
  course("03660", "AP Human Geography", "Social Studies", [9, 10, 11, 12], "AP", "Year", 1.0, "In Person", ["human geography", "global", "social science", "ap"], { realWorldPriority: 74 }),
  course("03645", "Psychology", "Social Studies", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["psychology", "medicine", "social science"], { realWorldPriority: 62 }),
  course("03625", "Crime & Justice", "Social Studies", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["crime", "justice", "law"], { realWorldPriority: 58 }),

  course("10112", "Computer Aided Drafting & Design (CADD)", "Technology Education", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["cadd", "engineering", "design", "architecture", "aerospace"], { realWorldPriority: 90 }),
  course("10132", "Mechanical Engineering & Design", "Technology Education", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["mechanical engineering", "design", "engineering", "aerospace"], { prerequisites: "ITE/POE/CADD or teacher recommendation", realWorldPriority: 89 }),
  course("10142", "Product Engineering & Design", "Technology Education", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["product design", "engineering", "design"], { prerequisites: "CADD and teacher recommendation", realWorldPriority: 82 }),
  course("10512", "Introduction to Engineering", "Technology Education", [10, 11, 12], "DE", "Year", 1.0, "In Person", ["engineering", "design", "aerospace", "stem", "portfolio"], { prerequisites: "CADD and teacher recommendation", realWorldPriority: 97 }),
  course("10521", "H Principles of Engineering", "Technology Education", [11, 12], "H", "Year", 1.0, "In Person", ["engineering", "design", "aerospace", "stem", "portfolio"], { prerequisites: "Introduction to Engineering and teacher recommendation", realWorldPriority: 96 }),
  course("10531", "H Engineering Design", "Technology Education", [12], "H", "Year", 1.0, "In Person", ["engineering", "design", "capstone", "aerospace", "portfolio"], { prerequisites: "Principles of Engineering and teacher recommendation", realWorldPriority: 94 }),

  course("06423O", "Personal Finance", "Business", [11, 12], "ST", "Semester", 0.5, "Online", ["personal finance", "money", "business", "graduation"], { realWorldPriority: 85 }),
  course("06424", "Investment Fundamentals", "Business", [10, 11, 12], "DE", "Semester", 0.5, "In Person", ["investing", "finance", "business", "money"], { realWorldPriority: 78 }),
  course("06132", "Accounting 1", "Business", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["accounting", "finance", "business"], { realWorldPriority: 72 }),
  course("06331", "Entrepreneurship", "Business", [10, 11, 12], "DE", "Year", 1.0, "In Person", ["entrepreneurship", "startup", "business", "marketing"], { prerequisites: "Any one Business course", realWorldPriority: 76 }),
  course("06322", "Business Law", "Business", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["business", "law", "civics"], { realWorldPriority: 68 }),

  course("05112", "CP French 1", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["french", "language", "world language"], { realWorldPriority: 68 }),
  course("05212", "CP German 1", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["german", "language", "world language"], { realWorldPriority: 68 }),
  course("05312", "CP Latin 1", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["latin", "language", "classics", "world language"], { realWorldPriority: 68 }),
  course("05412", "CP Spanish 1", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["spanish", "language", "world language"], { realWorldPriority: 68 }),
  course("05460", "AP Spanish Language & Culture", "World Language", [12], "AP", "Year", 1.0, "In Person", ["spanish", "language", "ap", "world language"], { realWorldPriority: 76 }),

  course("1311R", "Lifelong Activities", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["pe", "fitness", "graduation"], { notes: "PE credit is calculated by school year: 0.5 per semester starting 2026-27, 0.25 before then, with special 0.2 freshman PE credit for older cohorts before Class of 2030.", realWorldPriority: 80 }),
  course("1312R", "Weight Training & Conditioning", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["pe", "fitness", "strength", "graduation"], { notes: "PE credit is calculated by school year: 0.5 per semester starting 2026-27, 0.25 before then, with special 0.2 freshman PE credit for older cohorts before Class of 2030.", realWorldPriority: 80 }),
  course("1313R", "Yoga", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["pe", "fitness", "wellness", "graduation"], { notes: "PE credit is calculated by school year: 0.5 per semester starting 2026-27, 0.25 before then, with special 0.2 freshman PE credit for older cohorts before Class of 2030.", realWorldPriority: 76 }),
  course("1314R", "Competitive Physical Education", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["pe", "fitness", "sports", "graduation"], { notes: "PE credit is calculated by school year: 0.5 per semester starting 2026-27, 0.25 before then, with special 0.2 freshman PE credit for older cohorts before Class of 2030.", realWorldPriority: 76 }),

  course("11115", "Music Theory", "Music", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["music", "theory", "arts"], { realWorldPriority: 55 }),
  course("11212", "Band", "Music", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["band", "music", "performance"], { realWorldPriority: 70, repeatable: true }),
  course("11432", "Choir", "Music", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["choir", "music", "performance"], { realWorldPriority: 70, repeatable: true }),
  course("08315", "Drawing 1", "Art", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["art", "drawing", "portfolio"], { realWorldPriority: 60 }),
  course("08715", "Digital Art & Design 1", "Art", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["digital art", "graphic design", "photoshop", "design"], { realWorldPriority: 68 }),
  course("08815", "Animation", "Art", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["animation", "digital art", "design"], { prerequisites: "Digital Art & Design 1", realWorldPriority: 60 }),
];

const ADDITIONAL_COURSES = [
  // Additional local course records restored so the app has a much larger coded-in catalog again.
  // These preserve chart-level metadata for rapid testing; descriptions are generated by helper logic.

  // Agriculture
  course("07115", "Animal Studies", "Agriculture", [9, 10, 11, 12], "CP", "Year", 1.0, "Online / In Person", ["animal science", "agriculture", "veterinary", "science"], { repeatable: true, realWorldPriority: 58 }),
  course("07215", "Horticulture", "Agriculture", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["plants", "agriculture", "environment", "science"], { repeatable: true, realWorldPriority: 56 }),
  course("07225", "Horticulture 2", "Agriculture", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["plants", "agriculture", "environment"], { repeatable: true, realWorldPriority: 54 }),

  // More English options
  course("01003C", "CP English 9 Co-taught", "English", [9], "CP", "Year", 1.0, "In Person", ["english", "writing", "literature"], { realWorldPriority: 74 }),
  course("01020O", "CP English 9/10", "English", [9, 10], "CP", "Year", 1.0, "Online", ["english", "online", "writing"], { realWorldPriority: 70 }),
  course("01019O", "H English 9/10", "English", [9, 10], "H", "Year", 1.0, "Online", ["english", "online", "honors", "writing"], { realWorldPriority: 75 }),
  course("01013C", "CP English 10 Co-taught", "English", [10], "CP", "Year", 1.0, "In Person", ["english", "writing"], { realWorldPriority: 73 }),
  course("01021O", "CP English 10/9", "English", [9, 10], "CP", "Year", 1.0, "Online", ["english", "online", "writing"], { realWorldPriority: 70 }),
  course("01022O", "H English 10/9", "English", [9, 10], "H", "Year", 1.0, "Online", ["english", "online", "honors"], { realWorldPriority: 75 }),
  course("01232O", "CP English 11/12", "English", [11, 12], "CP", "Year", 1.0, "Online", ["english", "online", "writing"], { realWorldPriority: 70 }),
  course("01231O", "H English 11/12", "English", [11, 12], "H", "Year", 1.0, "Online", ["english", "online", "honors"], { realWorldPriority: 74 }),
  course("01112H", "Literature for Change", "English", [11], "CP", "Year", 1.0, "Hybrid", ["english", "hybrid", "change", "writing"], { realWorldPriority: 70 }),
  course("01123H", "Honors Literature for Change", "English", [11], "H", "Year", 1.0, "Hybrid", ["english", "hybrid", "honors", "change"], { realWorldPriority: 74 }),
  course("01920", "IB Language & Literature HL Year 1", "English", [11], "IB", "Year", 1.0, "In Person", ["ib", "english", "literature", "writing"], { realWorldPriority: 82 }),
  course("01221O", "CP English 12/11", "English", [11, 12], "CP", "Year", 1.0, "Online", ["english", "online"], { realWorldPriority: 70 }),
  course("01222O", "H English 12/11", "English", [11, 12], "H", "Year", 1.0, "Online", ["english", "online", "honors"], { realWorldPriority: 74 }),
  course("01212H", "Literature of Success", "English", [12], "CP", "Year", 1.0, "Hybrid", ["english", "hybrid", "success"], { realWorldPriority: 70 }),
  course("01213H", "Honors Literature of Success", "English", [12], "H", "Year", 1.0, "Hybrid", ["english", "hybrid", "honors", "success"], { realWorldPriority: 74 }),
  course("01930", "IB Language & Literature HL Year 2", "English", [12], "IB", "Year", 1.0, "In Person", ["ib", "english", "literature"], { realWorldPriority: 82 }),
  course("20208", "Academic Reading & Vocabulary", "English", [9, 10, 11, 12], "UW", "Year", 1.0, "In Person", ["reading", "vocabulary", "support"], { repeatable: true, realWorldPriority: 45 }),
  course("20209", "Academic Reading & Vocabulary", "English", [9, 10, 11, 12], "UW", "Year", 0.5, "In Person", ["reading", "vocabulary", "support"], { repeatable: true, realWorldPriority: 45 }),
  course("01900", "English for English Learners", "English", [9, 10, 11, 12], "ST", "Year", 1.0, "In Person", ["english", "language", "support"], { repeatable: true, realWorldPriority: 45 }),
  course("01815", "History of Film", "English", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["film", "english", "analysis"], { realWorldPriority: 48 }),
  course("01615", "Journalism", "English", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["journalism", "writing", "media"], { realWorldPriority: 55 }),
  course("01813O", "SAT Reading Prep", "English", [10, 11, 12], "UW", "Marking Period", 0.25, "Online", ["sat", "reading", "test prep"], { repeatable: true, realWorldPriority: 50 }),

  // Art
  course("08215", "Ceramics 1", "Art", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["art", "clay", "design"], { realWorldPriority: 48 }),
  course("08225", "Ceramics 2", "Art", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["art", "clay", "design"], { prerequisites: "Ceramics 1", realWorldPriority: 48 }),
  course("08235", "Ceramics 3", "Art", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["art", "clay", "portfolio"], { prerequisites: "Ceramics 2", realWorldPriority: 48 }),
  course("08245", "Ceramics 4", "Art", [10, 11, 12], "DE", "Semester", 0.5, "In Person", ["art", "clay", "dual enrollment", "portfolio"], { prerequisites: "Ceramics 3", realWorldPriority: 55 }),
  course("08325", "Drawing 2", "Art", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["art", "drawing", "portfolio"], { prerequisites: "Drawing 1", realWorldPriority: 52 }),
  course("08320", "DE Drawing 2", "Art", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["art", "drawing", "dual enrollment", "portfolio"], { prerequisites: "Drawing 1", realWorldPriority: 55 }),
  course("08415", "Painting 1", "Art", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["art", "painting", "portfolio"], { realWorldPriority: 50 }),
  course("08425", "Painting 2", "Art", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["art", "painting", "portfolio"], { prerequisites: "Painting 1", realWorldPriority: 50 }),
  course("08420", "DE Painting 2", "Art", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["art", "painting", "dual enrollment"], { prerequisites: "Painting 1", realWorldPriority: 55 }),
  course("08515", "Sculpture", "Art", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["art", "sculpture", "3d design"], { realWorldPriority: 48 }),
  course("08612", "Studio Art", "Art", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["art", "portfolio", "design"], { prerequisites: "Drawing 1 & Painting 1 or teacher permission", realWorldPriority: 58 }),
  course("08611", "Honors Studio Art", "Art", [10, 11, 12], "H", "Year", 1.0, "In Person", ["art", "portfolio", "design"], { prerequisites: "Drawing 1 & Painting 1 or teacher permission", realWorldPriority: 62 }),
  course("08620", "AP Studio Art", "Art", [10, 11, 12], "AP", "Year", 1.0, "In Person", ["art", "portfolio", "design", "college"], { prerequisites: "2 fine arts courses or teacher permission", realWorldPriority: 70 }),
  course("08725", "Digital Art & Design 2", "Art", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["digital art", "graphic design", "illustrator", "design"], { prerequisites: "Digital Art & Design 1", realWorldPriority: 66 }),
  course("08735", "Digital Art & Design 3", "Art", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["digital art", "graphic design", "portfolio"], { prerequisites: "Digital Art & Design 1 & 2", realWorldPriority: 60 }),
  course("08912", "Yearbook Design", "Art", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["yearbook", "journalism", "design"], { repeatable: true, realWorldPriority: 50 }),
  course("08902", "Yearbook Design", "Art", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["yearbook", "journalism", "design"], { repeatable: true, realWorldPriority: 50 }),
  course("08901", "Honors Yearbook Design", "Art", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["yearbook", "journalism", "leadership", "design"], { repeatable: true, realWorldPriority: 55 }),
  course("08945", "Fundamentals of Art Therapy", "Art", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["art", "therapy", "psychology"], { realWorldPriority: 50 }),

  // Business additional
  course("06711", "DECA Business Writing", "Business", [9, 10, 11, 12], "H", "Semester", 0.5, "Online", ["business", "deca", "writing", "competition"], { repeatable: true, prerequisites: "Business Education teacher recommendation", realWorldPriority: 64 }),
  course("06141", "Accounting 2", "Business", [9, 10, 11, 12], "DE", "Semester", 0.5, "In Person", ["accounting", "finance", "business"], { prerequisites: "Accounting 1", realWorldPriority: 70 }),
  course("06151", "Accounting 3", "Business", [10, 11, 12], "H", "Year", 1.0, "In Person", ["accounting", "finance", "business"], { prerequisites: "Accounting 2", realWorldPriority: 72 }),
  course("06212", "Advertising", "Business", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["advertising", "marketing", "business"], { realWorldPriority: 58 }),
  course("06312", "Business Dynamics", "Business", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["business", "management", "marketing", "finance"], { realWorldPriority: 65 }),
  course("06532", "Marketing Management", "Business", [11, 12], "DE", "Year", 1.0, "In Person", ["marketing", "business", "deca"], { realWorldPriority: 74 }),
  course("06330", "IB Business Management SL", "Business", [10, 11, 12], "IB", "Year", 1.0, "In Person", ["business", "ib", "management", "global"], { realWorldPriority: 78 }),
  course("06512", "Sports Marketing", "Business", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["sports", "marketing", "business"], { realWorldPriority: 58 }),

  // Family & Consumer Science
  course("09115", "Child Development 1", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["child development", "education", "family"], { realWorldPriority: 48 }),
  course("09125", "Child Development 2", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["child development", "education", "family"], { realWorldPriority: 48 }),
  course("09215", "Culinary Arts 1", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["culinary", "food", "hospitality"], { realWorldPriority: 48 }),
  course("09225", "Culinary Arts 2", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["culinary", "food", "hospitality"], { prerequisites: "Culinary Arts 1", realWorldPriority: 48 }),
  course("09315", "Global & Gourmet Foods", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["culinary", "food", "global culture"], { realWorldPriority: 48 }),
  course("09713", "Baking & Pastry Arts", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["baking", "culinary", "food"], { realWorldPriority: 48 }),
  course("09515", "Interior Design", "Family & Consumer Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["interior design", "design", "architecture"], { realWorldPriority: 50 }),

  // Health & PE additional
  course("12000", "Health & Wellness", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["health", "graduation"], { realWorldPriority: 75 }),
  course("12000O", "Online Health & Wellness", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["health", "online", "graduation"], { realWorldPriority: 72 }),
  course("13415O", "Sports Officiating", "Health & Physical Education", [9, 10, 11, 12], "ST", "Year", 0.5, "Online", ["sports", "officiating", "online"], { realWorldPriority: 48 }),
  course("13421", "Essentials of Personal Training", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["fitness", "training", "health"], { realWorldPriority: 52 }),
  course("13420", "Introduction to Athletic Coaching Education", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["coaching", "sports", "leadership"], { realWorldPriority: 52 }),
  course("13315", "Athletic Training 1", "Health & Physical Education", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["athletic training", "sports medicine", "health"], { repeatable: true, realWorldPriority: 62 }),
  course("13335", "Athletic Training 2", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["athletic training", "sports medicine", "health"], { prerequisites: "Athletic Training 1", realWorldPriority: 58 }),
  course("13416", "Sports Management", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["sports", "management", "business"], { realWorldPriority: 50 }),
  course("13413", "Sports Psychology", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["sports", "psychology", "performance"], { realWorldPriority: 52 }),
  course("13413O", "Online Sports Psychology", "Health & Physical Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["sports", "psychology", "online"], { realWorldPriority: 50 }),

  // IB
  course("02950", "IB Mathematics: Applications & Interpretation SL Year 1", "International Baccalaureate", [11], "IB", "Year", 1.0, "In Person", ["ib", "math", "applications", "statistics"], { prerequisites: "CP Algebra 2 or H Algebra 2", realWorldPriority: 80 }),
  course("02960", "IB Mathematics: Applications & Interpretation SL Year 2", "International Baccalaureate", [12], "IB", "Year", 1.0, "In Person", ["ib", "math", "applications", "calculus"], { prerequisites: "IB Math Applications & Interpretation SL Year 1", realWorldPriority: 80 }),
  course("03920IB", "IB Philosophy SL", "International Baccalaureate", [10, 11, 12], "IB", "Year", 1.0, "In Person", ["philosophy", "ib", "ethics"], { realWorldPriority: 72 }),
  course("091111", "IB Core Year 1", "International Baccalaureate", [11], "H", "Year", 1.0, "Hybrid", ["ib", "career", "service", "portfolio"], { prerequisites: "Concurrent enrollment in IBCP", realWorldPriority: 75 }),
  course("091112", "IB Core Year 2", "International Baccalaureate", [12], "H", "Year", 1.0, "Hybrid", ["ib", "career", "service", "portfolio"], { prerequisites: "IB Core Year 1", realWorldPriority: 75 }),

  // Science additional
  course("04222C", "CP Earth Science Co-taught", "Science", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["earth science", "science", "environment"], { realWorldPriority: 74 }),
  course("04332C", "CP Biology Co-taught", "Science", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["biology", "science", "medicine"], { realWorldPriority: 80 }),
  course("04462", "Fundamentals of Chemistry & Physics", "Science", [11, 12], "CP", "Year", 1.0, "In Person", ["chemistry", "physics", "science", "trades"], { realWorldPriority: 70 }),
  course("04452", "Academic Chemistry", "Science", [11, 12], "CP", "Year", 1.0, "In Person", ["chemistry", "science"], { realWorldPriority: 76 }),
  course("04352", "CP Biotechnology", "Science", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["biotechnology", "biology", "medicine", "science"], { prerequisites: "CP/H Biology", realWorldPriority: 82 }),
  course("04361H", "Ecology: Temperate & Tropical Systems", "Science", [10, 11, 12], "H", "Year", 1.0, "Hybrid", ["ecology", "environment", "biology", "science"], { prerequisites: "CP/H Biology", realWorldPriority: 78 }),
  course("04732FG", "Foundations of Genetics", "Science", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["genetics", "biology", "medicine", "science"], { prerequisites: "CP/H Biology", realWorldPriority: 80 }),
  course("04353", "Introduction to Beekeeping", "Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["beekeeping", "agriculture", "environment", "science"], { realWorldPriority: 48 }),
  course("04884O", "Science of the National Parks", "Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["environment", "national parks", "online", "science"], { realWorldPriority: 48 }),
  course("04842", "Oceanography", "Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["oceanography", "earth science", "environment"], { realWorldPriority: 48 }),
  course("04883O", "Natural Disasters", "Science", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["earth science", "natural disasters", "online"], { realWorldPriority: 48 }),

  // Social studies additional
  course("03133", "ST Western Civilization", "Social Studies", [9], "ST", "Year", 1.0, "In Person", ["history", "western civilization"], { realWorldPriority: 68 }),
  course("03233", "ST 20th Century American History", "Social Studies", [10], "ST", "Year", 1.0, "In Person", ["american history", "history"], { realWorldPriority: 68 }),
  course("03333", "ST US Government & Economics", "Social Studies", [11], "ST", "Year", 1.0, "In Person", ["government", "economics", "civics"], { realWorldPriority: 68 }),
  course("03430", "AP Government & Politics: Comparative", "Social Studies", [11, 12], "AP", "Year", 1.0, "In Person", ["government", "politics", "global", "ap"], { realWorldPriority: 78 }),
  course("03600", "AP European History", "Social Studies", [11, 12], "AP", "Year", 1.0, "Online", ["european history", "ap", "online", "history"], { realWorldPriority: 76 }),
  course("03920", "IB Philosophy SL", "Social Studies", [10, 11, 12], "IB", "Year", 1.0, "In Person", ["philosophy", "ib", "ethics", "humanities"], { realWorldPriority: 72 }),
  course("03243", "African American Studies 1", "Social Studies", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["history", "african american studies"], { realWorldPriority: 52 }),
  course("03253", "African American Studies 2", "Social Studies", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["history", "african american studies"], { realWorldPriority: 52 }),
  course("03543", "Economics", "Social Studies", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["economics", "finance", "business"], { realWorldPriority: 58 }),
  course("03633H", "Holocaust & Genocide Studies", "Social Studies", [10, 11, 12], "ST", "Semester", 0.5, "Online", ["history", "genocide studies", "online"], { realWorldPriority: 52 }),
  course("03665O", "Psychology of Happiness", "Social Studies", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["psychology", "wellness", "online"], { realWorldPriority: 50 }),
  course("03605", "Sociology of Sport", "Social Studies", [10, 11, 12], "ST", "Semester", 0.5, "In Person", ["sociology", "sports", "social science"], { realWorldPriority: 50 }),
  course("03604O", "Sociology", "Social Studies", [11, 12], "ST", "Semester", 0.5, "Online", ["sociology", "online", "social science"], { realWorldPriority: 50 }),

  // Technology additional
  course("10122", "Architectural Engineering & Design", "Technology Education", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["architecture", "engineering", "design"], { prerequisites: "ITE/POE/CADD or teacher recommendation", realWorldPriority: 82 }),
  course("10522", "CP Principles of Engineering", "Technology Education", [11, 12], "CP", "Year", 1.0, "In Person", ["engineering", "design", "aerospace", "stem"], { prerequisites: "Introduction to Engineering and teacher recommendation", realWorldPriority: 92 }),
  course("10532", "CP Engineering Design", "Technology Education", [12], "CP", "Year", 1.0, "In Person", ["engineering", "design", "capstone", "aerospace"], { prerequisites: "Principles of Engineering and teacher recommendation", realWorldPriority: 90 }),
  course("10215", "Introduction to Photography", "Technology Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["photography", "media", "art"], { realWorldPriority: 48 }),
  course("10225", "Digital Photography", "Technology Education", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["photography", "media", "art"], { prerequisites: "Introduction to Photography", realWorldPriority: 48 }),
  course("10312", "Video Production", "Technology Education", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["video", "media", "production"], { realWorldPriority: 52 }),
  course("10352", "Film Production", "Technology Education", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["film", "media", "production"], { realWorldPriority: 52 }),
  course("10332", "Television Production", "Technology Education", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["television", "media", "production"], { repeatable: true, realWorldPriority: 54 }),
  course("10361", "Advanced Film Production", "Technology Education", [10, 11, 12], "H", "Year", 1.0, "In Person", ["film", "media", "production", "honors"], { repeatable: true, realWorldPriority: 58 }),

  // World language additional
  course("05111", "H French 1", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["french", "language", "honors"], { realWorldPriority: 70 }),
  course("05122", "CP French 2", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["french", "language"], { realWorldPriority: 68 }),
  course("05121", "H French 2", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["french", "language", "honors"], { realWorldPriority: 70 }),
  course("05132", "CP French 3", "World Language", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["french", "language"], { realWorldPriority: 68 }),
  course("05131", "H French 3", "World Language", [10, 11, 12], "H", "Year", 1.0, "In Person", ["french", "language", "honors"], { realWorldPriority: 70 }),
  course("05142", "CP French 4", "World Language", [11, 12], "CP", "Year", 1.0, "In Person", ["french", "language"], { realWorldPriority: 68 }),
  course("05141", "DE French 4", "World Language", [11, 12], "DE", "Year", 1.0, "In Person", ["french", "language", "dual enrollment"], { realWorldPriority: 72 }),
  course("05141O", "Online DE French 4", "World Language", [11, 12], "DE", "Year", 1.0, "Online", ["french", "language", "online"], { realWorldPriority: 70 }),
  course("05151", "DE French 5", "World Language", [12], "DE", "Year", 1.0, "In Person", ["french", "language"], { realWorldPriority: 72 }),
  course("05160", "AP French Language & Culture", "World Language", [12], "AP", "Year", 1.0, "In Person", ["french", "language", "ap"], { realWorldPriority: 74 }),
  course("05211", "H German 1", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["german", "language", "honors"], { realWorldPriority: 70 }),
  course("05222", "CP German 2", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["german", "language"], { realWorldPriority: 68 }),
  course("05221", "H German 2", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["german", "language", "honors"], { realWorldPriority: 70 }),
  course("05232", "CP German 3", "World Language", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["german", "language"], { realWorldPriority: 68 }),
  course("05231", "H German 3", "World Language", [10, 11, 12], "H", "Year", 1.0, "In Person", ["german", "language", "honors"], { realWorldPriority: 70 }),
  course("05242", "CP German 4", "World Language", [11, 12], "CP", "Year", 1.0, "In Person", ["german", "language"], { realWorldPriority: 68 }),
  course("05241", "H German 4", "World Language", [11, 12], "H", "Year", 1.0, "In Person", ["german", "language", "honors"], { realWorldPriority: 70 }),
  course("05251", "CP German 5", "World Language", [12], "CP", "Year", 1.0, "In Person", ["german", "language"], { realWorldPriority: 68 }),
  course("05260", "AP German Language & Culture", "World Language", [12], "AP", "Year", 1.0, "In Person", ["german", "language", "ap"], { realWorldPriority: 74 }),
  course("05311", "H Latin 1", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["latin", "language", "classics", "honors"], { realWorldPriority: 70 }),
  course("05322", "CP Latin 2", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["latin", "language", "classics"], { realWorldPriority: 68 }),
  course("05321", "H Latin 2", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["latin", "language", "classics", "honors"], { realWorldPriority: 70 }),
  course("05332", "CP Latin 3", "World Language", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["latin", "language", "classics"], { realWorldPriority: 68 }),
  course("05331", "H Latin 3", "World Language", [10, 11, 12], "H", "Year", 1.0, "In Person", ["latin", "language", "classics", "honors"], { realWorldPriority: 70 }),
  course("05342", "CP Latin 4", "World Language", [11, 12], "CP", "Year", 1.0, "In Person", ["latin", "language", "classics"], { realWorldPriority: 68 }),
  course("05341", "DE Latin 4", "World Language", [11, 12], "DE", "Year", 1.0, "In Person", ["latin", "language", "classics"], { realWorldPriority: 72 }),
  course("05351", "CP Latin 5", "World Language", [12], "CP", "Year", 1.0, "In Person", ["latin", "language", "classics"], { realWorldPriority: 68 }),
  course("05360", "AP Latin", "World Language", [12], "AP", "Year", 1.0, "In Person", ["latin", "language", "ap", "classics"], { realWorldPriority: 74 }),
  course("05411", "H Spanish 1", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["spanish", "language", "honors"], { realWorldPriority: 70 }),
  course("05402", "Spanish 1-B", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["spanish", "language"], { realWorldPriority: 66 }),
  course("05462", "Spanish 1 Part A", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["spanish", "language"], { realWorldPriority: 66 }),
  course("05422", "CP Spanish 2", "World Language", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["spanish", "language"], { realWorldPriority: 68 }),
  course("05421", "H Spanish 2", "World Language", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["spanish", "language", "honors"], { realWorldPriority: 70 }),
  course("05432", "CP Spanish 3", "World Language", [10, 11, 12], "CP", "Year", 1.0, "In Person", ["spanish", "language"], { realWorldPriority: 68 }),
  course("05431", "H Spanish 3", "World Language", [10, 11, 12], "H", "Year", 1.0, "In Person", ["spanish", "language", "honors"], { realWorldPriority: 70 }),
  course("05442", "CP Spanish 4", "World Language", [11, 12], "CP", "Year", 1.0, "In Person", ["spanish", "language"], { realWorldPriority: 68 }),
  course("05441", "DE Spanish 4", "World Language", [11, 12], "DE", "Year", 1.0, "In Person", ["spanish", "language", "dual enrollment"], { realWorldPriority: 72 }),
  course("05451", "DE Spanish 5", "World Language", [12], "DE", "Year", 1.0, "In Person", ["spanish", "language", "dual enrollment"], { realWorldPriority: 72 }),
  course("05372O", "Mythology", "World Language", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["mythology", "classics", "online"], { realWorldPriority: 45 }),
  course("05170O", "French Culture", "World Language", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["french", "culture", "online"], { realWorldPriority: 45 }),
  course("05373O", "Roman Archaeology", "World Language", [9, 10, 11, 12], "ST", "Semester", 0.5, "Online", ["roman", "archaeology", "classics", "online"], { realWorldPriority: 45 }),

  // Music additional
  course("11125", "AP Music Theory", "Music", [11, 12], "AP", "Year", 1.0, "In Person", ["music", "theory", "ap"], { prerequisites: "Music Theory and instructor approval", realWorldPriority: 70 }),
  course("11135", "Music History", "Music", [9, 10, 11, 12], "ST", "Semester", 0.5, "In Person", ["music", "history"], { realWorldPriority: 45 }),
  course("11211", "Honors Band", "Music", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["band", "music", "performance", "honors"], { repeatable: true, realWorldPriority: 72 }),
  course("11312", "Orchestra", "Music", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["orchestra", "music", "performance"], { repeatable: true, realWorldPriority: 70 }),
  course("11311", "Honors Orchestra", "Music", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["orchestra", "music", "performance", "honors"], { repeatable: true, realWorldPriority: 72 }),
  course("11431", "Honors Choir", "Music", [9, 10, 11, 12], "H", "Year", 1.0, "In Person", ["choir", "music", "performance", "honors"], { repeatable: true, realWorldPriority: 72 }),
  course("11451", "Chamber Choir", "Music", [10, 11, 12], "H", "Year", 1.0, "In Person", ["choir", "music", "performance", "honors"], { repeatable: true, prerequisites: "Teacher recommendation", realWorldPriority: 72 }),
  course("11952", "Music Contract", "Music", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["music", "independent", "performance"], { repeatable: true, prerequisites: "Teacher recommendation", realWorldPriority: 60 }),
  course("11953", "Music Contract", "Music", [9, 10, 11, 12], "CP", "Semester", 0.5, "In Person", ["music", "independent", "performance"], { repeatable: true, prerequisites: "Teacher recommendation", realWorldPriority: 60 }),

  // NJROTC
  course("16500", "CP Naval Science", "NJROTC", [9, 10, 11, 12], "CP", "Year", 1.0, "In Person", ["njrotc", "leadership", "service"], { repeatable: true, realWorldPriority: 58 }),
  course("16051CP", "CP Naval Science", "NJROTC", [9, 10, 11, 12], "CP", "Year", 0.5, "In Person", ["njrotc", "leadership", "service"], { repeatable: true, realWorldPriority: 56 }),
  course("16050", "Honors Naval Science", "NJROTC", [12], "H", "Year", 1.0, "In Person", ["njrotc", "leadership", "service", "honors"], { repeatable: true, prerequisites: "CP Naval Science via teacher recommendation", realWorldPriority: 62 }),
  course("16051H", "Honors Naval Science", "NJROTC", [12], "H", "Year", 0.5, "In Person", ["njrotc", "leadership", "service", "honors"], { repeatable: true, prerequisites: "CP Naval Science via teacher recommendation", realWorldPriority: 62 }),

  // Supplemental / TCHS / OHSPSA
  course("45035", "Gifted Enrichment", "Supplemental", [9, 10, 11, 12], "H", "Semester", 0.25, "In Person", ["gifted", "enrichment"], { repeatable: true, realWorldPriority: 48 }),
  course("14375", "Driver Education", "Supplemental", [9, 10, 11, 12], "ST", "Semester", 0.25, "In Person", ["driver education"], { realWorldPriority: 42 }),
  course("14375O", "Online Driver Education", "Supplemental", [9, 10, 11, 12], "ST", "Semester", 0.25, "Online", ["driver education", "online"], { realWorldPriority: 40 }),
  course("SCS", "School/Community Service", "Supplemental", [12], "UW", "Semester/Year", 0.5, "In Person", ["service", "community"], { realWorldPriority: 45 }),
  course("19201", "Allied Health Science", "Supplemental", [12], "DE", "Year", 2.0, "In Person", ["allied health", "medicine", "healthcare"], { realWorldPriority: 82 }),
  course("19210", "Teacher Leadership Academy", "Supplemental", [12], "DE", "Year", 2.0, "In Person", ["teaching", "education", "leadership"], { realWorldPriority: 72 }),
  course("1911P-AH", "TCHS Allied Health", "TCHS-Pickering", [12], "DE", "Year", 2.0, "Off Campus", ["tchs", "healthcare", "medicine"], { realWorldPriority: 78 }),
  course("1911P-AS", "TCHS Animal Science", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "animal science", "agriculture"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-ACT", "TCHS Automotive Collision Technology", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "automotive", "trades"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-AST", "TCHS Automotive Service Technology", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "automotive", "trades"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-CARP", "TCHS Carpentry", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "carpentry", "trades"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-CADM", "TCHS Commercial Art & Design Media", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "art", "design", "media"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-COS", "TCHS Cosmetology", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "cosmetology"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-CJ", "TCHS Criminal Justice & Police Sciences", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "criminal justice", "law"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-CA", "TCHS Culinary Arts", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "culinary", "food"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-DMSC", "TCHS Digital Media & Sound Communications", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "digital media", "sound"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-ECE", "TCHS Early Childhood Care & Education", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "education", "childcare"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-EO", "TCHS Electrical Occupations", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "electrical", "trades"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-HCP", "TCHS Health Career Pathways", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "healthcare", "medicine"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-HVAC", "TCHS HVAC & Refrigeration Technology", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "hvac", "trades"], { repeatable: true, realWorldPriority: 55 }),
  course("1911P-TLA", "TCHS Teacher Leadership Academy", "TCHS-Pickering", [12], "DE", "Year", 2.0, "Off Campus", ["tchs", "teaching", "education"], { realWorldPriority: 70 }),
  course("1911P-WELD", "TCHS Welding & Metal Fabrications", "TCHS-Pickering", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["tchs", "welding", "trades"], { repeatable: true, realWorldPriority: 55 }),
  course("19400", "OHSPSA Protective Services", "OHSPSA", [10, 11, 12], "ST", "Year", 3.0, "Off Campus", ["protective services", "homeland security", "law"], { repeatable: true, realWorldPriority: 55 }),
];

const COURSES = [...CORE_COURSES, ...ADDITIONAL_COURSES];

function estimateCurrentGrade(graduationYear, date = TODAY) {
  const y = Number(graduationYear);
  if (!y) return 9;
  const month = date.getMonth() + 1;
  const schoolYearEnd = month >= 8 ? date.getFullYear() + 1 : date.getFullYear();
  const grade = 12 - (y - schoolYearEnd);
  return Math.max(9, Math.min(12, grade));
}

function requiresFreshmanHealth(graduationYear) {
  return Number(graduationYear) >= 2030;
}

function requirementSet(graduationYear) {
  const y = Number(graduationYear);
  const personalFinanceRequired = y >= 2028;
  return {
    English: 4.0,
    Mathematics: 3.0,
    Science: 3.0,
    "Social Studies": 3.0,
    "Physical Education": 1.0,
    Health: 0.5,
    "Personal Finance": personalFinanceRequired ? 0.5 : 0,
    Electives: personalFinanceRequired ? 8.5 : 9.0,
  };
}

function createBlankSchedules(graduationYear) {
  const base = {};
  for (const grade of GRADES) base[grade] = [];
  if (requiresFreshmanHealth(graduationYear)) {
    base[9] = [{ id: crypto.randomUUID?.() || `${Date.now()}-health`, courseCode: "12999", period: 1, term: "Full Year", labDay: "Everyday", expectedPercent: "92", locked: true }];
  }
  return base;
}

function normalizeSchedulesForGraduationYear(prev, graduationYear) {
  const next = structuredClone(prev);
  for (const grade of GRADES) if (!next[grade]) next[grade] = [];
  const hasHealth = next[9].some((entry) => entry.courseCode === "12999");

  if (requiresFreshmanHealth(graduationYear) && !hasHealth) {
    const used = new Set(next[9].map((entry) => Number(entry.period)));
    const openPeriod = SCHEDULE_PERIODS.find((p) => !used.has(p)) || 1;
    next[9].push({ id: crypto.randomUUID?.() || `${Date.now()}-health`, courseCode: "12999", period: openPeriod, term: "Full Year", labDay: "Everyday", expectedPercent: "92", locked: true });
  }

  if (!requiresFreshmanHealth(graduationYear)) {
    next[9] = next[9].filter((entry) => entry.courseCode !== "12999");
  }

  return next;
}

function levelClass(level) {
  const map = {
    AP: "bg-red-100 text-red-800 border-red-200",
    IB: "bg-rose-100 text-rose-800 border-rose-200",
    DE: "bg-purple-100 text-purple-800 border-purple-200",
    H: "bg-amber-100 text-amber-800 border-amber-200",
    CP: "bg-sky-100 text-sky-800 border-sky-200",
    ST: "bg-slate-100 text-slate-700 border-slate-200",
    UW: "bg-zinc-100 text-zinc-600 border-zinc-200",
  };
  return map[level] || "bg-slate-100 text-slate-700 border-slate-200";
}

function getCategory(courseItem) {
  if (courseItem.countsAs) return "MULTI";
  if (courseItem.department === "English") return "English";
  if (courseItem.department === "Mathematics" && !courseItem.name.toLowerCase().includes("sat")) return "Mathematics";
  if (courseItem.department === "Science") return "Science";
  if (courseItem.department === "Social Studies") return "Social Studies";
  if (courseItem.name.toLowerCase().includes("health")) return "Health";
  if (courseItem.tags.includes("pe")) return "Physical Education";
  if (courseItem.tags.includes("personal finance") || courseItem.name.toLowerCase().includes("financial algebra")) return "Personal Finance";
  return "Electives";
}

function schoolYearEndForGrade(graduationYear, grade) {
  return Number(graduationYear) - (12 - Number(grade));
}

function peCreditForGrade(graduationYear, grade) {
  const schoolYearEnd = schoolYearEndForGrade(graduationYear, grade);
  if (schoolYearEnd >= 2027) return 0.5;
  if (Number(grade) === 9 && Number(graduationYear) < 2030) return 0.2;
  return 0.25;
}

function effectiveCredits(courseItem, grade, graduationYear) {
  if (!courseItem) return 0;
  if (courseItem.tags?.includes("pe")) return peCreditForGrade(graduationYear, grade);
  return Number(courseItem.credits || 0);
}

function shortDescription(courseItem) {
  const dept = courseItem.department;
  const tagText = courseItem.tags.slice(0, 3).join(", ");
  if (courseItem.name.includes("AP Physics C")) return "A calculus-based physics course focused on advanced mechanics or electromagnetism for students aiming at engineering or physical science.";
  if (courseItem.name.includes("AP Calculus")) return "A college-level calculus course that strongly supports engineering, physics, computer science, and advanced STEM pathways.";
  if (courseItem.name.includes("Introduction to Engineering")) return "A design-focused engineering course using teamwork, technical documentation, prototyping, and applied STEM problem solving.";
  if (courseItem.name.includes("CADD")) return "An introductory drafting and design course that builds technical drawing and CAD skills used in engineering and architecture.";
  if (courseItem.name.includes("9th Grade Health")) return "A 9th-grade wellness course that counts toward both Health and Physical Education graduation requirements for Class of 2030+.";
  return `A ${courseItem.length.toLowerCase()} ${dept} course focused on ${tagText}.`;
}

function goalFitExplanation(courseItem, goalText) {
  const text = goalText.toLowerCase();
  const courseText = `${courseItem.name} ${courseItem.department} ${courseItem.tags.join(" ")}`.toLowerCase();
  const overlaps = courseItem.tags.filter((tag) => text.includes(tag) || tag.split(" ").some((part) => part.length > 3 && text.includes(part)));
  if (text.includes("aerospace") && courseText.includes("physics")) return "This is highly connected to aerospace because physics, especially mechanics, is central to aircraft, rockets, motion, forces, and engineering design.";
  if (text.includes("engineering") && courseText.includes("calculus")) return "This strongly supports engineering because calculus is a foundation for physics, mechanics, modeling, and many college engineering programs.";
  if ((text.includes("software") || text.includes("ai") || text.includes("computer")) && courseText.includes("programming")) return "This fits technology goals because programming courses build the coding base needed for software, AI, data, and technical projects.";
  if ((text.includes("medicine") || text.includes("doctor") || text.includes("health")) && (courseText.includes("biology") || courseText.includes("anatomy") || courseText.includes("chemistry"))) return "This fits health and medicine goals because it strengthens the biology/chemistry foundation used in medical and life-science fields.";
  if (overlaps.length) return `This connects to your typed goals through: ${overlaps.slice(0, 4).join(", ")}.`;
  if (courseItem.weighted) return "This may help academic rigor and weighted GPA, but its connection to your typed goals is indirect.";
  return "This is more of a general elective or requirement fit than a direct match to your typed goals.";
}

function semanticScore(courseItem, profile) {
  const goal = profile.goals.toLowerCase();
  const blob = `${courseItem.name} ${courseItem.department} ${courseItem.tags.join(" ")} ${courseItem.notes}`.toLowerCase();
  let score = 35;
  const conceptGroups = [
    { concepts: ["aerospace", "rocket", "airplane", "aviation", "space"], courseWords: ["aerospace", "physics", "calculus", "engineering", "mechanical", "astronomy", "cadd"], weight: 35 },
    { concepts: ["engineering", "stem", "robotics", "mechanical", "civil"], courseWords: ["engineering", "calculus", "physics", "chemistry", "cadd", "programming", "design"], weight: 32 },
    { concepts: ["computer", "software", "coding", "programming", "ai", "data"], courseWords: ["computer science", "programming", "python", "java", "data", "statistics"], weight: 30 },
    { concepts: ["medicine", "doctor", "nursing", "pre-med", "healthcare"], courseWords: ["biology", "chemistry", "anatomy", "genetics", "psychology", "health"], weight: 30 },
    { concepts: ["business", "finance", "entrepreneur", "startup", "investment"], courseWords: ["business", "finance", "investment", "accounting", "economics", "entrepreneurship"], weight: 28 },
    { concepts: ["law", "politics", "government", "justice"], courseWords: ["government", "law", "crime", "justice", "politics"], weight: 26 },
    { concepts: ["art", "design", "animation", "media", "architecture"], courseWords: ["art", "design", "animation", "photography", "architecture", "digital"], weight: 24 },
  ];
  for (const group of conceptGroups) if (group.concepts.some((w) => goal.includes(w)) && group.courseWords.some((w) => blob.includes(w))) score += group.weight;
  for (const w of goal.split(/[^a-z0-9]+/).filter((w) => w.length > 3)) if (blob.includes(w)) score += 5;
  if (courseItem.grades.includes(estimateCurrentGrade(profile.graduationYear))) score += 8;
  if (profile.gpaFocus && courseItem.weighted) score += 6;
  if (profile.workload === "Light" && courseItem.workload >= 4) score -= 20;
  if (profile.workload === "Moderate" && courseItem.workload >= 5) score -= 10;
  if (profile.workload === "Challenging" && courseItem.workload >= 4) score += 5;
  if (profile.workload === "Maximum" && ["AP", "IB", "DE", "H"].includes(courseItem.level)) score += 10;
  if (profile.extracurriculars === "High" && courseItem.workload >= 5) score -= 5;
  score += Math.round((courseItem.realWorldPriority - 50) / 3);
  return Math.max(0, Math.min(100, Math.round(score)));
}

const OJRHS_GPA_SCALE = {
  100: { standard: 4.0, cp: 4.5, honors: 5.0, apib: 5.3 },
  99: { standard: 4.0, cp: 4.5, honors: 5.0, apib: 5.3 },
  98: { standard: 4.0, cp: 4.5, honors: 5.0, apib: 5.3 },
  97: { standard: 4.0, cp: 4.5, honors: 5.0, apib: 5.3 },
  96: { standard: 4.0, cp: 4.4, honors: 4.9, apib: 5.2 },
  95: { standard: 4.0, cp: 4.3, honors: 4.8, apib: 5.1 },
  94: { standard: 4.0, cp: 4.2, honors: 4.7, apib: 5.0 },
  93: { standard: 4.0, cp: 4.1, honors: 4.6, apib: 4.9 },
  92: { standard: 4.0, cp: 4.1, honors: 4.5, apib: 4.8 },
  91: { standard: 3.7, cp: 3.9, honors: 4.4, apib: 4.7 },
  90: { standard: 3.7, cp: 3.8, honors: 4.3, apib: 4.6 },
  89: { standard: 3.7, cp: 3.8, honors: 4.2, apib: 4.5 },
  88: { standard: 3.3, cp: 3.6, honors: 4.1, apib: 4.4 },
  87: { standard: 3.3, cp: 3.5, honors: 4.0, apib: 4.3 },
  86: { standard: 3.3, cp: 3.4, honors: 3.9, apib: 4.2 },
  85: { standard: 3.0, cp: 3.3, honors: 3.8, apib: 4.1 },
  84: { standard: 3.0, cp: 3.2, honors: 3.7, apib: 4.0 },
  83: { standard: 3.0, cp: 3.1, honors: 3.6, apib: 3.9 },
  82: { standard: 2.7, cp: 3.0, honors: 3.5, apib: 3.8 },
  81: { standard: 2.7, cp: 2.9, honors: 3.4, apib: 3.7 },
  80: { standard: 2.7, cp: 2.8, honors: 3.3, apib: 3.6 },
  79: { standard: 2.3, cp: 2.7, honors: 3.2, apib: 3.5 },
  78: { standard: 2.3, cp: 2.6, honors: 3.1, apib: 3.4 },
  77: { standard: 2.3, cp: 2.5, honors: 3.0, apib: 3.3 },
  76: { standard: 2.0, cp: 2.4, honors: 2.9, apib: 3.2 },
  75: { standard: 2.0, cp: 2.3, honors: 2.8, apib: 3.1 },
  74: { standard: 2.0, cp: 2.2, honors: 2.7, apib: 3.0 },
  73: { standard: 1.7, cp: 2.1, honors: 2.6, apib: 2.9 },
  72: { standard: 1.7, cp: 2.0, honors: 2.5, apib: 2.8 },
  71: { standard: 1.7, cp: 1.9, honors: 2.4, apib: 2.7 },
  70: { standard: 1.3, cp: 1.8, honors: 2.3, apib: 2.6 },
  69: { standard: 1.3, cp: 1.7, honors: 2.2, apib: 2.5 },
  68: { standard: 1.3, cp: 1.6, honors: 2.1, apib: 2.4 },
  67: { standard: 1.0, cp: 1.5, honors: 2.0, apib: 2.3 },
  66: { standard: 1.0, cp: 1.4, honors: 1.9, apib: 2.2 },
  65: { standard: 1.0, cp: 1.3, honors: 1.8, apib: 2.1 },
};

function getOjrGpaColumn(level, courseName = "") {
  const name = String(courseName).toLowerCase();
  if (name.includes("ib core")) return "honors";
  if (["AP", "IB"].includes(level)) return "apib";
  if (level === "DE") return "apib"; // Prototype assumption: DE is treated as the highest weighted level unless adjusted later.
  if (level === "H") return "honors";
  if (level === "CP") return "cp";
  return "standard";
}

function ojrhsGpaPoints(percent, level, courseName = "") {
  const rounded = Math.round(Number(percent));
  if (Number.isNaN(rounded)) return 0;
  if (rounded < 65) return 0;
  const capped = Math.max(65, Math.min(100, rounded));
  const column = getOjrGpaColumn(level, courseName);
  return OJRHS_GPA_SCALE[capped]?.[column] ?? 0;
}

function standardGpaPoints(percent) {
  const rounded = Math.round(Number(percent));
  if (Number.isNaN(rounded)) return 0;
  if (rounded < 65) return 0;
  const capped = Math.max(65, Math.min(100, rounded));
  return OJRHS_GPA_SCALE[capped]?.standard ?? 0;
}

function gpaFromRows(rows) {
  let credits = 0, weighted = 0, unweighted = 0;
  for (const row of rows) {
    const c = Number(row.credits);
    if (!c) continue;
    credits += c;
    unweighted += standardGpaPoints(row.percent) * c;
    weighted += ojrhsGpaPoints(row.percent, row.level, row.name) * c;
  }
  return { credits, weighted: credits ? weighted / credits : 0, unweighted: credits ? unweighted / credits : 0 };
}

function scheduledRowsForGrade(schedules, grade, graduationYear) {
  return schedules[grade]
    .map((entry) => ({ entry, course: COURSES.find((item) => item.code === entry.courseCode) }))
    .filter((x) => x.course)
    .map(({ entry, course }) => ({
      id: entry.id || `${grade}-${course.code}-${entry.term || "Full Year"}`,
      name: `${course.name}${entry.deliveryMode === "Online" ? " (Online)" : entry.term && entry.term !== "Full Year" ? ` (${entry.term})` : ""}`,
      percent: entry.expectedPercent || "92",
      level: course.level,
      credits: effectiveCredits(course, grade, graduationYear),
    }));
}

function isOnlineEntry(entry) {
  return entry?.deliveryMode === "Online";
}

function isHalfYearCourse(courseItem) {
  return courseItem?.length === "Semester" || Number(courseItem?.credits) <= 0.5;
}

function isRepeatableCourse(courseItem) {
  return Boolean(courseItem?.repeatable || courseItem?.tags?.includes("pe"));
}

function termsConflict(existingTerm, newTerm) {
  const a = existingTerm || "Full Year";
  const b = newTerm || "Full Year";
  if (a === "Full Year" || b === "Full Year") return true;
  return a === b;
}

function validatePlacement({ schedules, grade, period, courseItem, term, prerequisitesConfirmed, deliveryMode, labPeriod, labDay }) {
  if (!courseItem) return "No course selected.";
  if (!courseItem.grades.includes(Number(grade)) && !prerequisitesConfirmed) return `${courseItem.name} is usually not open to grade ${grade}. Check the prerequisite/counselor approval box to place it anyway.`;
  if (deliveryMode !== "Online" && !SCHEDULE_PERIODS.includes(Number(period))) return `Period ${period} cannot be scheduled because Period ${FLEX_PERIOD} is FLEX.`;
  if (courseItem.lab && deliveryMode !== "Online") {
    if (!SCHEDULE_PERIODS.includes(Number(labPeriod))) return `You must choose a valid lab period for ${courseItem.name}. Period ${FLEX_PERIOD} is FLEX.`;
    if (Number(labPeriod) === Number(period)) return `The lab period cannot be the same as the main class period for ${courseItem.name}. Choose a different period for the A/B lab.`;
    if (!labDay || labDay === "Lab TBD") return `You must choose either A-Day Lab or B-Day Lab for ${courseItem.name}.`;
  }

  const yearSchedule = schedules[grade] || [];
  const sameCourseCount = yearSchedule.filter((entry) => entry.courseCode === courseItem.code).length;
  if (!isRepeatableCourse(courseItem) && sameCourseCount > 0) return `${courseItem.name} is already in the grade ${grade} schedule.`;
  if (isRepeatableCourse(courseItem) && sameCourseCount >= 2) return `${courseItem.name} is repeatable, but this planner limits repeatable courses to twice per school year.`;

  const inPersonEntries = yearSchedule.filter((entry) => !isOnlineEntry(entry));
  const fullYearCount = inPersonEntries.filter((entry) => (entry.term || "Full Year") === "Full Year").length;
  const usedPeriods = new Set(inPersonEntries.map((entry) => Number(entry.period)));
  const selectedPeriodAlreadyUsed = usedPeriods.has(Number(period));
  if (deliveryMode !== "Online" && fullYearCount >= SCHEDULE_PERIODS.length && !selectedPeriodAlreadyUsed) return `Grade ${grade} already has ${SCHEDULE_PERIODS.length} full-year period slots filled because Period ${FLEX_PERIOD} is FLEX.`;

  const periodEntries = deliveryMode === "Online" ? [] : yearSchedule.filter((entry) => !isOnlineEntry(entry) && (Number(entry.period) === Number(period) || Number(entry.labPeriod) === Number(period)));
  for (const existingPeriod of periodEntries) {
    const existingCourse = COURSES.find((item) => item.code === existingPeriod.courseCode);

    // AP science labs can sometimes share a lab period only when they are opposite A/B lab days.
    const bothLabs = existingCourse?.lab && courseItem.lab;
    const oppositeLabDays = bothLabs && existingPeriod.labDay !== term && existingPeriod.labDay !== "Everyday" && term !== "Everyday";
    if (bothLabs && oppositeLabDays) continue;

    // Two semester courses can share the same period only when one is Semester 1 and the other is Semester 2.
    if (isHalfYearCourse(existingCourse) && isHalfYearCourse(courseItem) && !termsConflict(existingPeriod.term, term)) continue;

    return `Period ${period} is already occupied by ${existingCourse?.name || "another course"}${existingPeriod.term ? ` (${existingPeriod.term})` : ""}.`;
  }

  if (courseItem.lab && deliveryMode !== "Online") {
    const labEntries = yearSchedule.filter((entry) => !isOnlineEntry(entry) && (Number(entry.labPeriod) === Number(labPeriod) || Number(entry.period) === Number(labPeriod)));
    for (const existingLab of labEntries) {
      const existingCourse = COURSES.find((item) => item.code === existingLab.courseCode);
      if (existingCourse?.lab && existingLab.labDay !== labDay) continue;
      if (isHalfYearCourse(existingCourse) && !termsConflict(existingLab.term, term)) continue;
      return `Lab period ${labPeriod} ${labDay} conflicts with ${existingCourse?.name || "another course"}.`;
    }
  }
  return "";
}

function placementLabLabel(courseItem, labDay) {
  if (!courseItem?.lab) return "Everyday";
  return labDay;
}

export default function WildcatPathV3() {
  const [tab, setTab] = useState("dashboard");
  const [profile, setProfile] = useState({
    name: "Student",
    graduationYear: "2028",
    goals: "Aerospace engineering, Georgia Tech, strong weighted GPA, programming, physics, and a balanced but challenging schedule",
    workload: "Challenging",
    extracurriculars: "High",
    gpaFocus: true,
    cumulativeGoalWeightedGpa: "4.50",
    cumulativeGoalUnweightedGpa: "3.90",
    yearlyWeightedGoals: { 9: "4.20", 10: "4.40", 11: "4.60", 12: "4.70" },
    optimizationPriority: "Meet GPA goals",
  });
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All");
  const [schedules, setSchedules] = useState(() => createBlankSchedules("2028"));
  const [history, setHistory] = useState({ 9: [], 10: [], 11: [], 12: [] });
  const [placementCourse, setPlacementCourse] = useState(null);
  const [placement, setPlacement] = useState({ grade: 11, period: 1, term: "Full Year", deliveryMode: "In Person", labPeriod: 3, labDay: "A-Day Lab", expectedPercent: "92", prerequisitesConfirmed: false });
  const [accountMessage, setAccountMessage] = useState("");
  const [placementError, setPlacementError] = useState("");
  const [summerCourses, setSummerCourses] = useState({ "Summer after 9th": [], "Summer after 10th": [], "Summer after 11th": [] });

  const currentGrade = estimateCurrentGrade(profile.graduationYear);
  const requirements = requirementSet(profile.graduationYear);
  const departments = ["All", ...Array.from(new Set(COURSES.map((item) => item.department))).sort()];

  useEffect(() => {
    setSchedules((prev) => normalizeSchedulesForGraduationYear(prev, profile.graduationYear));
  }, [profile.graduationYear]);

  const scoredCourses = useMemo(() => COURSES.map((item) => ({ ...item, match: semanticScore(item, profile) }))
    .filter((item) => {
      const blob = `${item.name} ${item.department} ${item.level} ${item.format} ${item.tags.join(" ")} ${item.notes}`.toLowerCase();
      return blob.includes(search.toLowerCase()) && (department === "All" || item.department === department);
    })
    .sort((a, b) => b.match - a.match || b.realWorldPriority - a.realWorldPriority), [profile, search, department]);

  const allScheduledItems = Object.entries(schedules).flatMap(([grade, entries]) => entries.map((entry) => ({ ...entry, scheduledGrade: Number(grade), course: COURSES.find((item) => item.code === entry.courseCode) }))).filter((x) => x.course);
  const apScienceLabs = allScheduledItems.filter((x) => x.course.lab && x.course.level === "AP");

  const credits = useMemo(() => {
    const result = Object.fromEntries(Object.keys(requirements).map((key) => [key, 0]));
    for (const item of allScheduledItems) {
      if (item.course.countsAs) {
        for (const [key, value] of Object.entries(item.course.countsAs)) result[key] += value;
      } else {
        const category = getCategory(item.course);
        result[category] = (result[category] || 0) + effectiveCredits(item.course, item.scheduledGrade, profile.graduationYear);
      }
    }
    return result;
  }, [schedules, requirements, allScheduledItems]);

  const cumulativeGpa = useMemo(() => {
    const rows = [];
    for (const grade of GRADES) rows.push(...history[grade], ...scheduledRowsForGrade(schedules, grade, profile.graduationYear));
    return gpaFromRows(rows);
  }, [history, schedules, profile.graduationYear]);

  function openPlacement(courseItem, preferredGrade = currentGrade) {
    const grade = courseItem.grades.includes(preferredGrade) ? preferredGrade : courseItem.grades[0];
    const used = new Set(schedules[grade]?.map((entry) => Number(entry.period)) || []);
    const period = SCHEDULE_PERIODS.find((p) => !used.has(p)) || 1;
    setPlacementCourse(courseItem);
    setPlacement({ grade, period, term: isHalfYearCourse(courseItem) ? "Semester 1" : "Full Year", deliveryMode: courseItem.format?.toLowerCase().includes("online") ? "Online" : "In Person", labPeriod: SCHEDULE_PERIODS.find((p) => p !== period) || 3, labDay: courseItem.lab ? "A-Day Lab" : "None", expectedPercent: "92", prerequisitesConfirmed: false });
    setPlacementError("");
  }

  function addCourseToSchedule() {
    const error = validatePlacement({ schedules, grade: Number(placement.grade), period: Number(placement.period), courseItem: placementCourse, term: placement.term, prerequisitesConfirmed: placement.prerequisitesConfirmed, deliveryMode: placement.deliveryMode, labPeriod: Number(placement.labPeriod), labDay: placement.labDay });
    if (error) {
      setPlacementError(error);
      return;
    }
    setSchedules((prev) => {
      const next = structuredClone(prev);
      next[placement.grade].push({ id: crypto.randomUUID?.() || `${Date.now()}-${placementCourse.code}`, courseCode: placementCourse.code, period: placement.deliveryMode === "Online" ? null : Number(placement.period), term: isHalfYearCourse(placementCourse) ? placement.term : "Full Year", deliveryMode: placement.deliveryMode, labPeriod: placementCourse.lab && placement.deliveryMode !== "Online" ? Number(placement.labPeriod) : null, labDay: placementCourse.lab && placement.deliveryMode !== "Online" ? placement.labDay : "None", expectedPercent: placement.expectedPercent || "92", locked: placementCourse.locked });
      return next;
    });
    setPlacementCourse(null);
  }

  function removeScheduledCourse(grade, entryId) {
    const entry = schedules[grade]?.find((x) => (x.id || x.courseCode) === entryId);
    const courseItem = COURSES.find((x) => x.code === entry?.courseCode);
    if (courseItem?.locked && requiresFreshmanHealth(profile.graduationYear)) {
      alert("9th Grade Health & Wellness is required for students in the Class of 2030 and above and cannot be removed from the 9th-grade schedule.");
      return;
    }
    setSchedules((prev) => ({ ...prev, [grade]: prev[grade].filter((x) => (x.id || x.courseCode) !== entryId) }));
  }

  function updateScheduledPercent(grade, entryId, expectedPercent) {
    setSchedules((prev) => ({ ...prev, [grade]: prev[grade].map((entry) => (entry.id || entry.courseCode) === entryId ? { ...entry, expectedPercent } : entry) }));
  }

  function saveAccount() {
    localStorage.setItem("wildcat-path-account", JSON.stringify({ profile, schedules, history, summerCourses }));
    setAccountMessage("Saved locally on this device.");
  }

  function loadAccount() {
    const raw = localStorage.getItem("wildcat-path-account");
    if (!raw) return setAccountMessage("No saved local account found on this device.");
    const parsed = JSON.parse(raw);
    setProfile(parsed.profile || profile);
    setSchedules(normalizeSchedulesForGraduationYear(parsed.schedules || createBlankSchedules(parsed.profile?.graduationYear || profile.graduationYear), parsed.profile?.graduationYear || profile.graduationYear));
    setHistory(parsed.history || history);
    setSummerCourses(parsed.summerCourses || { "Summer after 9th": [], "Summer after 10th": [], "Summer after 11th": [] });
    setAccountMessage("Loaded local saved account.");
  }

  const tabs = [
    ["dashboard", "Home"],
    ["courses", "Courses"],
    ["recommend", "AI Recommendations"],
    ["schedule", "Schedules + GPA"],
    ["graduation", "Graduation"],
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-white text-zinc-950">
      <header className="sticky top-0 z-30 border-b border-red-100 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-red-700 text-xl font-black text-white shadow-lg shadow-red-200">W</div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-red-800">Wildcat Path</h1>
                <p className="text-sm text-zinc-600">OJRHS course planning, GPA, graduation, and local AI recommendations</p>
              </div>
            </div>
          </motion.div>
          <nav className="flex flex-wrap items-center gap-2">
            {tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`rounded-full px-4 py-2 text-sm font-bold transition-all ${tab === key ? "bg-red-700 text-white shadow-lg shadow-red-200" : "bg-red-50 text-red-800 hover:bg-red-100"}`}>{label}</button>)}
            <button onClick={() => setTab("account")} className="rounded-full bg-zinc-950 px-4 py-2 text-sm font-black text-white shadow-lg shadow-zinc-200">Log in / Sign up</button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <AnimatePresence mode="wait">
          <motion.section key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.22 }}>
            {tab === "dashboard" && <Dashboard profile={profile} setProfile={setProfile} currentGrade={currentGrade} scoredCourses={scoredCourses} openPlacement={openPlacement} cumulativeGpa={cumulativeGpa} schedules={schedules} graduationYear={profile.graduationYear} />}
            {tab === "courses" && <Courses courses={scoredCourses} search={search} setSearch={setSearch} department={department} setDepartment={setDepartment} departments={departments} profile={profile} openPlacement={openPlacement} currentGrade={currentGrade} />}
            {tab === "recommend" && <Recommendations courses={scoredCourses.slice(0, 18)} profile={profile} openPlacement={openPlacement} currentGrade={currentGrade} />}
            {tab === "schedule" && <Schedules schedules={schedules} setSchedules={setSchedules} removeScheduledCourse={removeScheduledCourse} updateScheduledPercent={updateScheduledPercent} apScienceLabs={apScienceLabs} profile={profile} setProfile={setProfile} graduationYear={profile.graduationYear} summerCourses={summerCourses} setSummerCourses={setSummerCourses} cumulativeGpa={cumulativeGpa} />}
            {tab === "graduation" && <Graduation requirements={requirements} credits={credits} graduationYear={profile.graduationYear} />}
            {tab === "account" && <Account saveAccount={saveAccount} loadAccount={loadAccount} accountMessage={accountMessage} />}
          </motion.section>
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {placementCourse && <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }} className="w-full max-w-lg rounded-3xl border border-red-100 bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-black text-red-800">Add to Schedule</h2>
            <p className="mt-1 text-sm text-zinc-600">Choose the grade year, class period, and expected grade. Period 4 is FLEX and cannot be scheduled. The course will automatically appear in the schedule GPA.</p>
            <div className="mt-4 rounded-2xl bg-red-50 p-4">
              <p className="font-bold">{placementCourse.name}</p>
              <p className="text-sm text-zinc-700">{shortDescription(placementCourse)}</p>
            </div>
            <div className="mt-4 grid gap-3">
              <Field label="Grade Year"><select className={INPUT} value={placement.grade} onChange={(e) => setPlacement({ ...placement, grade: Number(e.target.value) })}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></Field>
              <Field label="Delivery"><select className={INPUT} value={placement.deliveryMode} onChange={(e) => setPlacement({ ...placement, deliveryMode: e.target.value })}>{DELIVERY_MODES.map((mode) => <option key={mode}>{mode}</option>)}</select></Field>
              {isHalfYearCourse(placementCourse) && !placementCourse.lab && <Field label="Semester"><select className={INPUT} value={placement.term} onChange={(e) => setPlacement({ ...placement, term: e.target.value })}><option>Semester 1</option><option>Semester 2</option></select></Field>}
              {placement.deliveryMode === "Online" ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">Online classes do not use a class period. They will appear in the Online Classes box for that grade.</div> : <div>
                <p className="mb-2 text-sm font-bold text-zinc-800">Class Period <span className="text-red-700">(Period 4 = FLEX, not selectable)</span></p>
                <div className="grid grid-cols-4 gap-2">{SCHEDULE_PERIODS.map((p) => {
                  const occupied = schedules[placement.grade]?.some((entry) => !isOnlineEntry(entry) && Number(entry.period) === p);
                  return <button key={p} type="button" onClick={() => setPlacement({ ...placement, period: p })} className={`rounded-2xl border px-3 py-3 font-black transition ${Number(placement.period) === p ? "border-red-700 bg-red-700 text-white" : occupied ? "border-red-200 bg-red-50 text-red-800" : "border-zinc-200 bg-white hover:bg-red-50"}`}>{p}{occupied && <span className="block text-[10px] font-bold">used</span>}</button>;
                })}</div>
              </div>}
              {placementCourse.lab && placement.deliveryMode !== "Online" && <div className="grid gap-3 md:grid-cols-2"><Field label="Lab Period"><select className={INPUT} value={placement.labPeriod} onChange={(e) => setPlacement({ ...placement, labPeriod: Number(e.target.value) })}>{SCHEDULE_PERIODS.map((p) => <option key={p} value={p}>Period {p}</option>)}</select></Field><Field label="Lab Day"><select className={INPUT} value={placement.labDay} onChange={(e) => setPlacement({ ...placement, labDay: e.target.value })}><option>A-Day Lab</option><option>B-Day Lab</option></select></Field></div>}
              <label className="flex items-start gap-2 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-900"><input type="checkbox" checked={placement.prerequisitesConfirmed} onChange={(e) => setPlacement({ ...placement, prerequisitesConfirmed: e.target.checked })} /> I confirm I have completed the prerequisites or have counselor/teacher approval for this placement.</label>
              <Field label="Expected Percent for GPA Plan"><input className={INPUT} type="number" min="0" max="100" value={placement.expectedPercent} onChange={(e) => setPlacement({ ...placement, expectedPercent: e.target.value })} /></Field>
            </div>
            {placementError && <p className="mt-4 rounded-2xl bg-red-100 p-3 text-sm font-bold text-red-800">{placementError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button className="rounded-full bg-zinc-100 px-4 py-2 font-bold" onClick={() => setPlacementCourse(null)}>Cancel</button>
              <button className="rounded-full bg-red-700 px-4 py-2 font-bold text-white" onClick={addCourseToSchedule}>Add Course</button>
            </div>
          </motion.div>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}

function Dashboard({ profile, setProfile, currentGrade, scoredCourses, openPlacement, cumulativeGpa, schedules, graduationYear }) {
  const scheduleOverview = GRADES.map((grade) => {
    const entries = schedules[grade] || [];
    const inPerson = entries.filter((entry) => !isOnlineEntry(entry)).length;
    const online = entries.filter(isOnlineEntry).length;
    const labCount = entries.filter((entry) => entry.labPeriod).length;
    const stats = gpaFromRows(scheduledRowsForGrade(schedules, grade, graduationYear));
    return { grade, inPerson, online, labCount, stats };
  });
  return <div className="space-y-6">
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-red-800 via-red-700 to-rose-600 p-6 text-white shadow-2xl shadow-red-200">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      <div className="absolute -bottom-20 left-20 h-56 w-56 rounded-full bg-yellow-300/20 blur-3xl" />
      <div className="relative z-10 grid gap-5 lg:grid-cols-3 lg:items-end">
        <div className="lg:col-span-2">
          <p className="text-sm font-black uppercase tracking-[0.25em] text-red-100">OJRHS Planner</p>
          <h2 className="mt-2 text-4xl font-black tracking-tight md:text-5xl">Welcome home, {profile.name || "Wildcat"}.</h2>
          <p className="mt-3 max-w-2xl text-sm text-red-50">Plan class periods, online courses, AP science labs, GPA goals, prerequisites, graduation requirements, and long-term academic direction in one place.</p>
        </div>
        <div className="rounded-3xl bg-white/15 p-4 backdrop-blur">
          <p className="text-sm font-bold text-red-100">Current projection</p>
          <p className="text-4xl font-black">{cumulativeGpa.weighted.toFixed(3)}</p>
          <p className="text-sm text-red-50">weighted cumulative GPA</p>
        </div>
      </div>
    </motion.div>
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <h2 className="text-xl font-black text-red-800">Student Setup</h2>
        <div className="mt-4 space-y-4">
          <Field label="Name"><input className={INPUT} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></Field>
          <Field label="Graduation Year"><input className={INPUT} type="number" value={profile.graduationYear} onChange={(e) => setProfile({ ...profile, graduationYear: e.target.value })} /></Field>
          <div className="rounded-2xl bg-red-50 p-4 text-sm"><b>Estimated current grade:</b> {currentGrade}th grade. {requiresFreshmanHealth(profile.graduationYear) ? "Class of 2030+ has 9th Grade Health & Wellness locked into freshman year." : "9th Grade Health & Wellness is not forced for this graduation year."}</div>
          <Field label="Typed Goals"><textarea className={`${INPUT} min-h-32`} value={profile.goals} onChange={(e) => setProfile({ ...profile, goals: e.target.value })} /></Field>
          <Field label="Desired Workload"><select className={INPUT} value={profile.workload} onChange={(e) => setProfile({ ...profile, workload: e.target.value })}>{["Light", "Moderate", "Challenging", "Maximum"].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Extracurricular Load"><select className={INPUT} value={profile.extracurriculars} onChange={(e) => setProfile({ ...profile, extracurriculars: e.target.value })}>{["Low", "Medium", "High"].map((x) => <option key={x}>{x}</option>)}</select></Field>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={profile.gpaFocus} onChange={(e) => setProfile({ ...profile, gpaFocus: e.target.checked })} /> Prioritize weighted GPA opportunities</label>
        </div>
      </Card>
      <div className="space-y-6 lg:col-span-2">
        <div className="grid gap-4 md:grid-cols-3">
          <Metric title="Course Records" value={COURSES.length} text="Locally coded; expanded catalog restored" />
          <Metric title="Current Grade" value={`${currentGrade}th`} text="Calculated from grad year" />
          <Metric title="Cumulative Weighted GPA" value={cumulativeGpa.weighted.toFixed(3)} text="Projected from scheduled classes" />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <h2 className="mb-4 text-xl font-black text-red-800">Top Recommendations</h2>
            <div className="grid gap-3">{scoredCourses.slice(0, 5).map((item) => <MiniCourse key={item.code} item={item} profile={profile} add={() => openPlacement(item)} />)}</div>
          </Card>
          <Card>
            <h2 className="mb-4 text-xl font-black text-red-800">Schedule Overview</h2>
            <div className="grid gap-3">{scheduleOverview.map((year) => <motion.div key={year.grade} whileHover={{ scale: 1.01 }} className="rounded-2xl border border-red-100 bg-gradient-to-r from-white to-red-50 p-3"><div className="flex items-center justify-between gap-3"><div><p className="font-black text-red-900">Grade {year.grade}</p><p className="text-xs text-zinc-600">{year.inPerson} in-person • {year.online} online • {year.labCount} lab-linked</p></div><div className="text-right"><p className="text-sm font-black text-red-800">{year.stats.weighted.toFixed(3)}</p><p className="text-[11px] text-zinc-500">W GPA</p></div></div></motion.div>)}</div>
          </Card>
        </div>
      </div>
    </div>
  </div>;
}

function Courses({ courses, search, setSearch, department, setDepartment, departments, profile, openPlacement }) {
  return <div className="space-y-5"><Card><h2 className="text-xl font-black text-red-800">Course Explorer</h2><div className="mt-4 grid gap-3 md:grid-cols-2"><input className={INPUT} placeholder="Search classes, tags, departments..." value={search} onChange={(e) => setSearch(e.target.value)} /><select className={INPUT} value={department} onChange={(e) => setDepartment(e.target.value)}>{departments.map((d) => <option key={d}>{d}</option>)}</select></div></Card><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{courses.map((item) => <CourseCard key={item.code} item={item} profile={profile} add={() => openPlacement(item)} />)}</div></div>;
}

function Recommendations({ courses, profile, openPlacement }) {
  return <div className="space-y-5"><Card><h2 className="text-xl font-black text-red-800">AI Recommendations</h2><p className="mt-2 text-sm text-zinc-700">This uses local semantic scoring based on your typed goals, grade eligibility, workload preference, GPA preference, and real-world course priority. No public API tab is included.</p></Card><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{courses.map((item) => <CourseCard key={item.code} item={item} profile={profile} add={() => openPlacement(item)} />)}</div></div>;
}

function Schedules({ schedules, setSchedules, removeScheduledCourse, updateScheduledPercent, apScienceLabs, profile, setProfile, graduationYear, summerCourses, setSummerCourses, cumulativeGpa }) {
  const [summerTerm, setSummerTerm] = useState("Summer after 9th");
  const [summerCourseCode, setSummerCourseCode] = useState(COURSES[0]?.code || "");
  const [optimizationMessage, setOptimizationMessage] = useState("");

  function addSummerCourse() {
    if (!summerCourseCode) return;
    const item = COURSES.find((course) => course.code === summerCourseCode);
    if (!item) return;
    setSummerCourses((prev) => {
      const existing = prev[summerTerm] || [];
      if (existing.some((entry) => entry.courseCode === summerCourseCode)) return prev;
      return { ...prev, [summerTerm]: [...existing, { id: crypto.randomUUID?.() || `${Date.now()}-${summerCourseCode}`, courseCode: summerCourseCode }] };
    });
  }

  function removeSummerCourse(term, entryId) {
    setSummerCourses((prev) => ({ ...prev, [term]: (prev[term] || []).filter((entry) => (entry.id || entry.courseCode) !== entryId) }));
  }

  function optimizeYear(grade) {
    const target = Number(profile.yearlyWeightedGoals?.[grade] || 0);
    if (!target || !schedules[grade]?.length) return `Grade ${grade}: no goal or no scheduled courses.`;

    const currentStats = gpaFromRows(scheduledRowsForGrade(schedules, grade, graduationYear));
    if (currentStats.weighted >= target) {
      return `Grade ${grade}: already meets the ${target.toFixed(2)} weighted GPA goal. No expected grades were lowered.`;
    }

    let bestPercent = null;
    for (let percent = 65; percent <= 100; percent++) {
      const testSchedules = structuredClone(schedules);
      testSchedules[grade] = testSchedules[grade].map((entry) => {
        const current = Number(entry.expectedPercent || 0);
        return { ...entry, expectedPercent: String(Math.max(current, percent)) };
      });
      const stats = gpaFromRows(scheduledRowsForGrade(testSchedules, grade, graduationYear));
      if (stats.weighted >= target) {
        bestPercent = percent;
        break;
      }
    }

    if (bestPercent === null) {
      setSchedules((prev) => ({
        ...prev,
        [grade]: prev[grade].map((entry) => {
          const current = Number(entry.expectedPercent || 0);
          return { ...entry, expectedPercent: String(Math.max(current, 100)) };
        })
      }));
      return `Grade ${grade}: even raising planned grades to 100% does not reach ${target.toFixed(2)} with the current course mix. Add more weighted rigor or lower the goal.`;
    }

    setSchedules((prev) => ({
      ...prev,
      [grade]: prev[grade].map((entry) => {
        const current = Number(entry.expectedPercent || 0);
        return { ...entry, expectedPercent: String(Math.max(current, bestPercent)) };
      })
    }));
    return `Grade ${grade}: raised lower planned grades up to at least ${bestPercent}% where needed. No expected grades were lowered.`;
  }

  function optimizeAllYears() {
    const messages = GRADES.map((grade) => optimizeYear(grade));
    const cumulativeTarget = Number(profile.cumulativeGoalWeightedGpa || 0);
    const cumulativeLine = cumulativeTarget && cumulativeGpa.weighted < cumulativeTarget
      ? `Cumulative note: after yearly optimization, recheck the cumulative GPA. If it is still below ${cumulativeTarget.toFixed(2)}, you may need stronger grades in past/current classes or additional weighted courses.`
      : `Cumulative note: your current cumulative estimate is ${cumulativeGpa.weighted.toFixed(3)} against a goal of ${profile.cumulativeGoalWeightedGpa}.`;
    setOptimizationMessage([...messages, cumulativeLine].join("\n"));
  }

  return <div className="space-y-6">
    <div className="rounded-3xl border-2 border-red-300 bg-red-50 p-5 shadow-sm"><h2 className="text-xl font-black text-red-800">Important AP Science Lab Scheduling Note</h2><p className="mt-2 text-sm text-red-950">AP weighted science courses with labs may meet every day plus an additional A/B-day lab period. Multiple AP sciences require careful lab matching. This prototype blocks normal period conflicts, but lab pairing still needs counselor verification.</p></div>
    <Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <div>
          <p className="text-sm font-bold text-zinc-500">Cumulative Weighted GPA</p>
          <p className="text-3xl font-black text-red-800">{cumulativeGpa.weighted.toFixed(3)}</p>
          <p className="text-sm text-zinc-600">Goal: {profile.cumulativeGoalWeightedGpa}</p>
        </div>
        <div>
          <p className="text-sm font-bold text-zinc-500">Cumulative Unweighted GPA</p>
          <p className="text-3xl font-black text-red-800">{cumulativeGpa.unweighted.toFixed(3)}</p>
          <p className="text-sm text-zinc-600">Goal: {profile.cumulativeGoalUnweightedGpa}</p>
        </div>
        <div className="flex items-center">
          <button onClick={optimizeAllYears} className="w-full rounded-full bg-red-700 px-4 py-3 font-black text-white shadow-lg shadow-red-200">Optimize to GPA Goals</button>
        </div>
      </div>
      <div className="mt-5 rounded-3xl border border-red-100 bg-gradient-to-br from-white to-red-50 p-4">
        <h2 className="text-lg font-black text-red-800">GPA Goal Settings</h2>
        <p className="mt-1 text-sm text-zinc-600">Set cumulative goals and separate weighted GPA goals for each school year. The optimizer will only raise planned grades; it will not lower any expected grades.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Goal Cumulative Weighted GPA"><input className={INPUT} type="number" step="0.01" value={profile.cumulativeGoalWeightedGpa || ""} onChange={(e) => setProfile({ ...profile, cumulativeGoalWeightedGpa: e.target.value })} /></Field>
          <Field label="Goal Cumulative Unweighted GPA"><input className={INPUT} type="number" step="0.01" value={profile.cumulativeGoalUnweightedGpa || ""} onChange={(e) => setProfile({ ...profile, cumulativeGoalUnweightedGpa: e.target.value })} /></Field>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          {GRADES.map((grade) => <Field key={grade} label={`Grade ${grade} Weighted Goal`}><input className={INPUT} type="number" step="0.01" value={profile.yearlyWeightedGoals?.[grade] || ""} onChange={(e) => setProfile({ ...profile, yearlyWeightedGoals: { ...profile.yearlyWeightedGoals, [grade]: e.target.value } })} /></Field>)}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Optimization Priority"><select className={INPUT} value={profile.optimizationPriority || "Meet GPA goals"} onChange={(e) => setProfile({ ...profile, optimizationPriority: e.target.value })}>{["Meet GPA goals", "Reduce workload", "Maximize rigor", "Balance GPA and workload"].map((x) => <option key={x}>{x}</option>)}</select></Field>
        </div>
      </div>
      <p className="mt-3 text-sm text-zinc-700">Optimization priority: <b>{profile.optimizationPriority}</b>. The current optimizer raises lower planned grades only as much as needed to meet each year’s weighted GPA goal.</p>
      {optimizationMessage && <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-900">{optimizationMessage}</pre>}
    </Card>
    {apScienceLabs.length >= 2 && <div className="rounded-3xl bg-red-700 p-5 font-bold text-white shadow-lg shadow-red-200">Multiple AP science labs detected. Make sure labs can pair on opposite A/B days or fit around a half-year/every-other-day course.</div>}
    <Card>
      <h2 className="text-xl font-black text-red-800">Summer School / Prerequisite Builder</h2>
      <p className="mt-2 text-sm text-zinc-700">Summer school here does not affect GPA. It is only used as a planning record for prerequisites between school years.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Field label="Summer Term"><select className={INPUT} value={summerTerm} onChange={(e) => setSummerTerm(e.target.value)}>{SUMMER_TERMS.map((term) => <option key={term}>{term}</option>)}</select></Field>
        <Field label="Course"><select className={INPUT} value={summerCourseCode} onChange={(e) => setSummerCourseCode(e.target.value)}>{COURSES.map((course) => <option key={course.code} value={course.code}>{course.name}</option>)}</select></Field>
        <div className="flex items-end"><button className="w-full rounded-full bg-red-700 px-4 py-2 font-bold text-white" onClick={addSummerCourse}>Add Summer Course</button></div>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">{SUMMER_TERMS.map((term) => <div key={term} className="rounded-2xl bg-red-50 p-3"><h3 className="font-black text-red-800">{term}</h3><div className="mt-2 space-y-2">{(summerCourses[term] || []).length === 0 && <p className="text-xs text-zinc-500">No summer courses added.</p>}{(summerCourses[term] || []).map((entry) => { const item = COURSES.find((course) => course.code === entry.courseCode); return <div key={entry.id || entry.courseCode} className="rounded-xl bg-white p-2 text-sm"><div className="flex items-start justify-between gap-2"><span>{item?.name}</span><button className="font-bold text-red-700" onClick={() => removeSummerCourse(term, entry.id || entry.courseCode)}>Remove</button></div></div>; })}</div></div>)}</div>
    </Card>
    <div className="grid gap-5 lg:grid-cols-2">{GRADES.map((grade) => {
      const scheduledRows = scheduledRowsForGrade(schedules, grade, graduationYear);
      const stats = gpaFromRows(scheduledRows);
      const yearGoal = Number(profile.yearlyWeightedGoals?.[grade] || 0);
      const goalGap = yearGoal - stats.weighted;
      return <Card key={grade}><div className="mb-3 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-black text-red-800">Grade {grade} Schedule + GPA</h2><p className="text-sm text-zinc-600">Class periods available: 1, 2, 3, 5, 6, 7, 8. Period 4 is FLEX and cannot be scheduled. Scheduled courses automatically count in this grade’s GPA plan.</p></div><div className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-800">W GPA: {stats.weighted.toFixed(3)}<br />UW GPA: {stats.unweighted.toFixed(3)}</div></div>{schedules[grade].length === 0 && <p className="text-sm text-zinc-500">No courses added yet.</p>}<div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3"><h3 className="font-black text-emerald-900">Online Classes</h3><div className="mt-2 space-y-2">{schedules[grade].filter(isOnlineEntry).length === 0 && <p className="text-xs text-emerald-800">No online classes added.</p>}{schedules[grade].filter(isOnlineEntry).map((entry) => { const item = COURSES.find((x) => x.code === entry.courseCode); return <div key={entry.id || entry.courseCode} className="rounded-xl bg-white p-2 text-sm"><div className="flex items-start justify-between gap-2"><span className="font-bold">{item?.name}</span><button className="font-bold text-red-700" onClick={() => removeScheduledCourse(grade, entry.id || entry.courseCode)}>Remove</button></div><div className="mt-2 max-w-xs"><Field label="Expected Percent"><input className={INPUT} type="number" min="0" max="100" value={entry.expectedPercent || "92"} onChange={(e) => updateScheduledPercent(grade, entry.id || entry.courseCode, e.target.value)} /></Field></div></div>; })}</div></div><div className="space-y-3">{schedules[grade].filter((entry) => !isOnlineEntry(entry)).map((entry) => { const item = COURSES.find((x) => x.code === entry.courseCode); return <div key={entry.id || entry.courseCode} className="rounded-2xl border border-red-100 bg-white p-3"><div className="flex items-start justify-between gap-3"><div><p className="font-black">{item?.name}</p><p className="text-sm text-zinc-600">Period {entry.period} • {entry.term || "Full Year"}{item?.lab ? ` • Lab: Period ${entry.labPeriod} ${entry.labDay}` : ""} • {effectiveCredits(item, grade, graduationYear)} credits • {item?.level}</p>{item?.locked && <p className="mt-1 text-xs font-bold text-red-700">Locked required course</p>}</div><button className="rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-800" onClick={() => removeScheduledCourse(grade, entry.id || entry.courseCode)}>Remove</button></div><div className="mt-3 max-w-xs"><Field label="Expected Percent"><input className={INPUT} type="number" min="0" max="100" value={entry.expectedPercent || "92"} onChange={(e) => updateScheduledPercent(grade, entry.id || entry.courseCode, e.target.value)} /></Field></div></div>; })}</div>{schedules[grade].length > 0 && <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-800">{goalGap <= 0 ? "This grade plan meets or exceeds this year’s weighted GPA goal." : `This grade plan is ${goalGap.toFixed(3)} below the Grade ${grade} weighted GPA goal using current expected grades.`}</p>}</Card>;
    })}</div>
  </div>;
}

function GpaHistory({ history, setHistory }) {
  function addRow(grade) { setHistory((prev) => ({ ...prev, [grade]: [...prev[grade], { id: Date.now(), name: "", percent: "", level: "CP", credits: "1.0" }] })); }
  function updateRow(grade, id, field, value) { setHistory((prev) => ({ ...prev, [grade]: prev[grade].map((row) => row.id === id ? { ...row, [field]: value } : row) })); }
  function removeRow(grade, id) { setHistory((prev) => ({ ...prev, [grade]: prev[grade].filter((row) => row.id !== id) })); }
  return <div className="space-y-5">{GRADES.map((grade) => { const stats = gpaFromRows(history[grade]); return <Card key={grade}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black text-red-800">Previous Grade {grade} GPA</h2><p className="text-sm text-zinc-600">Weighted: {stats.weighted.toFixed(3)} • Unweighted: {stats.unweighted.toFixed(3)} • Credits: {stats.credits.toFixed(2)}</p></div><button className="rounded-full bg-red-700 px-4 py-2 font-bold text-white" onClick={() => addRow(grade)}>Add Previous Class</button></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead><tr className="text-left text-zinc-500"><th className="p-2">Course</th><th className="p-2">Percent</th><th className="p-2">Level</th><th className="p-2">Credits</th><th /></tr></thead><tbody>{history[grade].map((row) => <tr key={row.id} className="border-t"><td className="p-2"><input className={INPUT} value={row.name} onChange={(e) => updateRow(grade, row.id, "name", e.target.value)} /></td><td className="p-2"><input className={INPUT} type="number" value={row.percent} onChange={(e) => updateRow(grade, row.id, "percent", e.target.value)} /></td><td className="p-2"><select className={INPUT} value={row.level} onChange={(e) => updateRow(grade, row.id, "level", e.target.value)}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></td><td className="p-2"><input className={INPUT} type="number" step="0.25" value={row.credits} onChange={(e) => updateRow(grade, row.id, "credits", e.target.value)} /></td><td className="p-2"><button className="rounded-full bg-red-50 px-3 py-1 font-bold text-red-800" onClick={() => removeRow(grade, row.id)}>Remove</button></td></tr>)}</tbody></table></div></Card>; })}</div>;
}

function Graduation({ requirements, credits, graduationYear }) {
  return <Card><h2 className="text-xl font-black text-red-800">Graduation Tracker</h2><p className="mt-2 text-sm text-zinc-700">Class of {graduationYear}: {Number(graduationYear) >= 2028 ? "Personal Finance required; electives requirement is 8.5." : "Personal Finance not required; electives requirement is 9.0."} Class of 2030+ also has 9th Grade Health & Wellness preset as a freshman requirement. PE requirement is 1.0.</p><div className="mt-5 space-y-4">{Object.entries(requirements).map(([key, required]) => { const earned = credits[key] || 0; const pct = required === 0 ? 100 : Math.min(100, (earned / required) * 100); return <div key={key}><div className="mb-1 flex justify-between text-sm font-bold"><span>{key}</span><span>{earned.toFixed(2)} / {required.toFixed(2)}</span></div><div className="h-3 overflow-hidden rounded-full bg-red-100"><motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} className="h-full rounded-full bg-red-700" /></div></div>; })}</div></Card>;
}

function Account({ saveAccount, loadAccount, accountMessage }) {
  return <Card><h2 className="text-xl font-black text-red-800">Saveable Account Prototype</h2><p className="mt-2 text-sm text-zinc-700">This saves locally on your device. No database is used in this version.</p><div className="mt-5 flex gap-3"><button className="rounded-full bg-red-700 px-4 py-2 font-bold text-white" onClick={saveAccount}>Save Local Account</button><button className="rounded-full bg-red-50 px-4 py-2 font-bold text-red-800" onClick={loadAccount}>Load Local Account</button></div>{accountMessage && <p className="mt-4 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-800">{accountMessage}</p>}</Card>;
}

function Card({ children, className = "" }) { return <div className={`rounded-3xl border border-red-100 bg-white p-5 shadow-sm shadow-red-50 ${className}`}>{children}</div>; }
function Field({ label, children }) { return <label className="block text-sm font-bold text-zinc-800">{label}{children}</label>; }
function Metric({ title, value, text }) { return <Card><p className="text-sm font-bold text-zinc-500">{title}</p><p className="mt-1 text-3xl font-black text-red-800">{value}</p><p className="mt-1 text-sm text-zinc-600">{text}</p></Card>; }
function MiniCourse({ item, profile, add }) { return <motion.button whileHover={{ y: -2 }} onClick={add} className="rounded-2xl border border-red-100 bg-red-50 p-4 text-left transition hover:bg-red-100"><div className="flex items-start justify-between gap-3"><p className="font-black text-red-950">{item.name}</p><span className="rounded-full bg-white px-2 py-1 text-sm font-black text-red-700">{item.match}%</span></div><p className="mt-1 text-xs text-zinc-700">{goalFitExplanation(item, profile.goals)}</p></motion.button>; }
function CourseCard({ item, profile, add }) { return <motion.article layout whileHover={{ y: -3 }} className="flex flex-col gap-3 rounded-3xl border border-red-100 bg-white p-5 shadow-sm shadow-red-50"><div className="flex items-start justify-between gap-3"><div><h3 className="font-black leading-tight text-red-950">{item.name}</h3><p className="text-sm text-zinc-600">{item.department} • {item.code}</p></div><span className={`rounded-full border px-2 py-1 text-xs font-black ${levelClass(item.level)}`}>{item.level}</span></div><p className="text-sm text-zinc-700"><b>What it is:</b> {shortDescription(item)}</p><p className="text-sm text-zinc-700"><b>Goal fit:</b> {goalFitExplanation(item, profile.goals)}</p><div className="grid grid-cols-2 gap-2 text-sm"><div className="rounded-2xl bg-red-50 p-2">Match: <b>{item.match}%</b></div><div className="rounded-2xl bg-red-50 p-2">Credits: <b>{item.credits}</b></div><div className="rounded-2xl bg-red-50 p-2">Workload: <b>{item.workload}/5</b></div><div className="rounded-2xl bg-red-50 p-2">Grades: <b>{item.grades.join(", ")}</b></div></div><p className="text-xs text-zinc-600"><b>Prereq:</b> {item.prerequisites}</p>{item.lab && <p className="rounded-2xl bg-red-700 p-3 text-xs font-bold text-white">AP Science Lab: may require an additional A/B-day lab period.</p>}<button onClick={add} className="mt-auto rounded-full bg-red-700 px-4 py-2 font-black text-white shadow-lg shadow-red-200 transition hover:bg-red-800">Add to a Schedule</button></motion.article>; }
