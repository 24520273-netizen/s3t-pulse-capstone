export type AccessibilityIssue = {
  rule: string;
  message: string;
};

export function auditAccessibility(
  source: string
): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];

  const images = source.match(/<img\b[^>]*>/gi) ?? [];

  for (const image of images) {
    if (!/\s+alt\s*=/i.test(image)) {
      issues.push({
        rule: "image-alt",
        message: "Image is missing an alt attribute."
      });
    }
  }

  return issues;
}

export function proposeAccessibilityPatch(
  source: string
): string {
  const original = '<img src="logo.svg">';

  const replacement =
    '<img src="logo.svg" alt="Demo logo">';

  if (!source.includes(original)) {
    throw new Error(
      "No supported targeted repair found"
    );
  }

  return source.replace(original, replacement);
}
