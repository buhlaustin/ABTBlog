// Nested Personal Career views. Top-level PERSONAL_CAREER_TABS stay unchanged.
export const CAREER_INNER_TABS = {
  overview: [
    ["snapshot", "Snapshot"],
    ["commitments", "Commitments"],
    ["timeline", "Timeline"],
  ],
  lifestyle: [
    ["snapshot", "Snapshot"],
    ["lifestyle", "Lifestyle"],
    ["spending", "Spending"],
    ["owned", "Owned Assets"],
    ["history", "History"],
  ],
  "personal-life": [
    ["snapshot", "Snapshot"],
    ["education", "Education"],
    ["travel", "Travel"],
    ["relationships", "Relationships"],
    ["family", "Family"],
    ["social", "Social Life"],
    ["development", "Development"],
    ["community", "Community"],
    ["timeline", "Timeline"],
  ],
  retrospective: [
    ["summary", "Summary"],
    ["timeline", "Timeline"],
  ],
  awards: [
    ["honors", "Honors"],
    ["awards", "Awards"],
  ],
};

export function careerInnerTabsFor(topTab) {
  return CAREER_INNER_TABS[topTab] || null;
}

export function resolveCareerInnerTab(topTab, uiState = {}) {
  const tabs = careerInnerTabsFor(topTab);
  if (!tabs) return null;
  const stored = uiState.careerInnerTabs && typeof uiState.careerInnerTabs === "object"
    ? uiState.careerInnerTabs[topTab]
    : uiState["careerInner_" + topTab];
  return tabs.some(([id]) => id === stored) ? stored : tabs[0][0];
}

export function careerInnerTabBar(topTab, activeId) {
  const tabs = careerInnerTabsFor(topTab);
  if (!tabs) return "";
  return (
    '<div class="sub-tabs finance-overview-tabs career-inner-tabs" role="tablist" aria-label="' +
    topTab.replace(/-/g, " ") +
    ' views" data-career-inner-tabs="' +
    topTab +
    '">' +
    tabs
      .map(
        ([id, label]) =>
          '<button type="button" role="tab" aria-selected="' +
          (activeId === id) +
          '" class="' +
          (activeId === id ? "selected" : "") +
          '" data-action="careerInnerTab" data-id="' +
          topTab +
          ":" +
          id +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}

export function splitTopLevelSections(html) {
  const text = String(html || "");
  const starts = [];
  const re = /<section[\s>]/g;
  let match;
  while ((match = re.exec(text))) starts.push(match.index);
  if (!starts.length) return text ? [text] : [];
  return starts.map((start, i) => text.slice(start, i + 1 < starts.length ? starts[i + 1] : text.length));
}
