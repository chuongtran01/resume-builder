/**
 * CSS for the ATS template
 */

/**
 * Get CSS styles for the ATS template
 * Uses Times New Roman font
 */
export function getCss(multiplier: number = 1.0): string {
  // Base preset with 11pt font size (maximum)
  const baseSpacing = {
    bodyPadding: '0.35in',
    bodyFontSize: 11, // Base: 11pt (stored as number)
    lineHeight: 1.6,  // Base line height
    headerMarginBottom: '8pt',
    headerPaddingBottom: '2pt',
    headerH1FontSize: 22, // Fixed: not scaled by the autofit multiplier
    headerH1MarginBottom: '2pt',
    headerContactFontSize: 8,
    headerContactSpanMargin: '0 2pt',
    sectionMarginBottom: '8pt',
    sectionTitleFontSize: 11,
    sectionTitleMarginBottom: '4pt',
    sectionTitlePaddingBottom: '2pt',
    summaryLineHeight: 1.6,
    summaryMarginBottom: '10pt',
    experienceItemMarginBottom: '6pt',
    experienceHeaderMarginBottom: '2pt',
    bulletMarginTop: '2pt',
    bulletMarginLeft: '16pt',
    bulletMarginBottom: '0.5pt',
    skillsCategoriesMarginTop: '4pt',
    skillCategoryMarginBottom: '0.5pt',
    skillCategoryNameMarginBottom: '2pt',
    certificationItemMarginBottom: '5pt',
    certificationIssuerMarginTop: '1pt',
  };

  // Apply multiplier to typography only
  const s = {
    ...baseSpacing,
    bodyFontSize: `${(baseSpacing.bodyFontSize * multiplier).toFixed(1)}pt`,
    lineHeight: Math.max(baseSpacing.lineHeight * multiplier, 1.0).toFixed(2),
    headerH1FontSize: `${baseSpacing.headerH1FontSize.toFixed(1)}pt`,
    headerContactFontSize: `${(baseSpacing.headerContactFontSize * multiplier).toFixed(1)}pt`,
    sectionTitleFontSize: `${(baseSpacing.sectionTitleFontSize * multiplier).toFixed(1)}pt`,
    summaryLineHeight: Math.max(baseSpacing.summaryLineHeight * multiplier, 1.0).toFixed(2),
  };

  return `
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: "Times New Roman", Times, serif;
      font-size: ${s.bodyFontSize};
      line-height: ${s.lineHeight};
      font-weight: 500;
      color: #000000;
      background-color: #ffffff;
      padding: ${s.bodyPadding};
    }

    .resume {
      max-width: 8.5in;
      margin: 0 auto;
      background-color: #ffffff;
    }

    .header {
      text-align: center;
      margin-bottom: ${s.headerMarginBottom};
      padding-bottom: ${s.headerPaddingBottom};
    }

    .header h1 {
      font-size: ${s.headerH1FontSize};
      font-weight: bold;
      margin-bottom: ${s.headerH1MarginBottom};
      color: #000000;
    }

    .header .contact-info {
      font-size: ${s.bodyFontSize};
      color: #000000;
      padding: 0;
    }

    .header .contact-info span {
      margin: ${s.headerContactSpanMargin};
    }

    .header .contact-info span:first-child {
      margin-left: 0;
    }

    .header .contact-info span:last-child {
      margin-right: 0;
    }

    .header .contact-info .separator {
      margin: 0 2pt;
      color: #000000;
    }

    .section {
      margin-bottom: ${s.sectionMarginBottom};
    }

    .section-title {
      font-size: ${s.sectionTitleFontSize};
      font-weight: bold;
      margin-bottom: ${s.sectionTitleMarginBottom};
      color: #000000;
      text-transform: uppercase;
      border-bottom: 1pt solid #000000;
      padding-bottom: ${s.sectionTitlePaddingBottom};
    }

    .summary {
      font-size: ${s.bodyFontSize};
      line-height: ${s.summaryLineHeight};
      margin-bottom: ${s.summaryMarginBottom};
      text-align: justify;
    }

    .experience-item,
    .education-item {
      margin-bottom: ${s.experienceItemMarginBottom};
    }

    .experience-header,
    .education-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: ${s.experienceHeaderMarginBottom};
    }

    .experience-title,
    .education-title {
      font-weight: normal;
      font-size: ${s.bodyFontSize};
      font-style: italic;
    }

    .experience-company,
    .education-institution {
      font-weight: bold;
      font-size: ${s.bodyFontSize};
    }

    .education-institution-gpa {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: ${s.experienceHeaderMarginBottom};
    }

    .education-gpa {
      font-size: ${s.bodyFontSize};
      color: #000000;
    }

    .experience-company-location {
      font-size: ${s.bodyFontSize};
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: ${s.experienceHeaderMarginBottom};
    }

    .experience-location {
      font-size: ${s.bodyFontSize};
      color: #000000;
      font-style: italic;
    }

    .education-location,
    .experience-dates,
    .education-dates {
      font-size: ${s.bodyFontSize};
      color: #000000;
      font-weight: bold;
    }

    .bullet-points {
      margin-top: ${s.bulletMarginTop};
      margin-left: ${s.bulletMarginLeft};
    }

    .bullet-points li {
      margin-bottom: ${s.bulletMarginBottom};
      font-size: ${s.bodyFontSize};
    }

    .skills-categories {
      margin-top: ${s.skillsCategoriesMarginTop};
      line-height: 1;
    }

    .skill-category {
      display: block;
      margin-bottom: ${s.skillCategoryMarginBottom};
      line-height: 1.2;
    }

    .skill-category-name {
      font-weight: bold;
      font-size: ${s.bodyFontSize};
    }

    .skill-items {
      font-size: ${s.bodyFontSize};
    }

    .certification-item,
    .project-item,
    .language-item,
    .award-item {
      margin-bottom: ${s.certificationItemMarginBottom};
    }

    .certification-name,
    .project-name,
    .award-name {
      font-weight: bold;
      font-size: ${s.bodyFontSize};
    }

    .certification-issuer,
    .project-description,
    .award-issuer {
      font-size: ${s.bodyFontSize};
      margin-top: ${s.certificationIssuerMarginTop};
    }

    @media print {
      body {
        padding: 0;
      }
      .resume {
        max-width: 100%;
      }
    }
  `;
}
