(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  // Shares below are the middle of each area's usual range on the licensure exam.
  // They guide practice mix only. They are not an official score report.
  const SUBCATEGORIES = [
    {
      id: "management-of-care",
      category: "safe-effective-care",
      categoryName: "Safe and effective care environment",
      name: "Management of care",
      weight: 18,
      blurb: "Coordinating care, setting priorities, assigning work, and protecting client rights."
    },
    {
      id: "safety-infection",
      category: "safe-effective-care",
      categoryName: "Safe and effective care environment",
      name: "Safety and infection prevention",
      weight: 13,
      blurb: "Keeping people safe and stopping infections from spreading."
    },
    {
      id: "health-promotion",
      category: "health-promotion",
      categoryName: "Health promotion and maintenance",
      name: "Health promotion and maintenance",
      weight: 9,
      blurb: "Growth, prevention, screening, and teaching across the lifespan."
    },
    {
      id: "psychosocial",
      category: "psychosocial",
      categoryName: "Psychosocial integrity",
      name: "Psychosocial integrity",
      weight: 9,
      blurb: "Coping, mental health, communication, and emotional support."
    },
    {
      id: "basic-care",
      category: "physiological",
      categoryName: "Physiological integrity",
      name: "Basic care and comfort",
      weight: 9,
      blurb: "Hygiene, rest, mobility, nutrition, elimination, and comfort measures."
    },
    {
      id: "pharmacology",
      category: "physiological",
      categoryName: "Physiological integrity",
      name: "Pharmacological and parenteral therapies",
      weight: 16,
      blurb: "Giving medications and IV therapy safely and watching the effects."
    },
    {
      id: "reduction-of-risk",
      category: "physiological",
      categoryName: "Physiological integrity",
      name: "Reduction of risk potential",
      weight: 12,
      blurb: "Spotting complications early and preparing for tests and procedures."
    },
    {
      id: "physiological-adaptation",
      category: "physiological",
      categoryName: "Physiological integrity",
      name: "Physiological adaptation",
      weight: 14,
      blurb: "Caring for unstable illness and for acute or chronic changes in the body."
    }
  ];

  const TYPES = [
    {
      id: "multiple-choice",
      name: "Multiple choice",
      how: "Choose the one best answer.",
      rule: "One point if you choose the best answer."
    },
    {
      id: "sata",
      name: "Select all that apply",
      how: "Select every option that applies, unless the question tells you to select a set number.",
      rule: "When the question says select all that apply, you gain a point for each correct selection and lose a point for each incorrect selection. The score cannot go below zero. When the question tells you to select a set number, each correct pick earns one point and a wrong pick does not subtract."
    },
    {
      id: "matrix-mc",
      name: "Matrix, one choice per row",
      how: "Choose one column in every row.",
      rule: "One point for each row that matches the correct column."
    },
    {
      id: "matrix-mr",
      name: "Matrix, multiple response",
      how: "In each row, select every column that applies.",
      rule: "Each row is scored plus/minus and cannot go below zero. Row scores are added together."
    },
    {
      id: "bowtie",
      name: "Bowtie",
      how: "Place 2 actions, 1 condition, and 2 parameters on the diagram. Drag a token, or select a token and then a space.",
      rule: "One point for each token in a correct space. The two action spaces are interchangeable, and so are the two parameter spaces. The most you can earn is 5."
    },
    {
      id: "dropdown-table",
      name: "Drop-down table",
      how: "Open each drop-down in the table and choose the phrase that fits that row.",
      rule: "One point for each drop-down you fill correctly."
    },
    {
      id: "dropdown-rationale",
      name: "Drop-down rationale",
      how: "For each pair, choose an action and the reason that goes with it.",
      rule: "A pair earns one point only when both the action and the reason are correct."
    },
    {
      id: "dropdown-cloze",
      name: "Drop-down cloze",
      how: "Open each drop-down and choose the phrase that completes the sentence.",
      rule: "One point for each blank you fill correctly."
    },
    {
      id: "drag-cloze",
      name: "Drag-and-drop cloze",
      how: "Choose a phrase, then choose a blank. You can also drag a phrase into a blank.",
      rule: "One point for each blank you fill correctly."
    },
    {
      id: "highlight-text",
      name: "Highlight text",
      how: "Select the words or findings that answer the question. Select again to undo.",
      rule: "You gain a point for each correct highlight and lose a point for each incorrect highlight. The score cannot go below zero."
    },
    {
      id: "highlight-table",
      name: "Highlight table",
      how: "Select the table values that answer the question. Select again to undo.",
      rule: "You gain a point for each correct highlight and lose a point for each incorrect highlight. The score cannot go below zero."
    },
    {
      id: "ordered-response",
      name: "Ordered response",
      how: "Put the steps in the order they should happen, first to last. Use Up and Down, or drag a step.",
      rule: "One point for each step that sits in the correct position."
    },
    {
      id: "numeric-entry",
      name: "Numeric entry",
      how: "Type the number only. The unit is shown beside the box. Round the way the question says.",
      rule: "One point if your number is within the accepted tolerance of the answer."
    },
    {
      id: "rhythm-strip",
      name: "Rhythm strip",
      how: "Read the drawing, then choose the best answer. Select all that apply when the question says to.",
      rule: "A single-answer strip is one point for the best choice. A select-all strip uses plus/minus scoring and cannot go below zero."
    }
  ];

  const SPECIALTIES = [
    { id: "med-surg", name: "Med-surg" },
    { id: "critical-care", name: "Critical care" },
    { id: "peds", name: "Pediatrics" },
    { id: "maternity", name: "Maternity and newborn" },
    { id: "psych", name: "Mental health" },
    { id: "community", name: "Community and home" },
    { id: "fundamentals", name: "Fundamentals" }
  ];

  const STEPS = [
    { id: "recognize-cues", name: "Recognize cues", help: "Which findings matter?" },
    { id: "analyze-cues", name: "Analyze cues", help: "What do those findings mean?" },
    { id: "prioritize-hypotheses", name: "Prioritize hypotheses", help: "What is the main problem?" },
    { id: "generate-solutions", name: "Generate solutions", help: "Which actions could help?" },
    { id: "take-action", name: "Take action", help: "What will you do?" },
    { id: "evaluate-outcomes", name: "Evaluate outcomes", help: "Did the situation improve?" }
  ];

  function subcategory(id) {
    return SUBCATEGORIES.find(function (item) { return item.id === id; }) || null;
  }

  function typeInfo(id) {
    return TYPES.find(function (item) { return item.id === id; }) || null;
  }

  function stepInfo(id) {
    return STEPS.find(function (item) { return item.id === id; }) || null;
  }

  function specialty(id) {
    return SPECIALTIES.find(function (item) { return item.id === id; }) || null;
  }

  function sizeWord(weight) {
    if (weight >= 15) return "This is usually one of the larger parts of the exam.";
    if (weight >= 11) return "This is usually a middle-sized part of the exam.";
    return "This is usually one of the smaller parts of the exam.";
  }

  Harbor.SUBCATEGORIES = SUBCATEGORIES;
  Harbor.TYPES = TYPES;
  Harbor.SPECIALTIES = SPECIALTIES;
  Harbor.STEPS = STEPS;
  Harbor.subcategory = subcategory;
  Harbor.typeInfo = typeInfo;
  Harbor.stepInfo = stepInfo;
  Harbor.specialty = specialty;
  Harbor.sizeWord = sizeWord;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      SUBCATEGORIES: SUBCATEGORIES,
      TYPES: TYPES,
      STEPS: STEPS
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
