import { jsPDF } from "jspdf";

/**
 * Native jsPDF Report Generator - Refined Version
 * Uses direct drawing functions for maximum stability and professional layout.
 */
export const generateTaskReportPDF = (task: any) => {
  const doc = new jsPDF({
    orientation: "p",
    unit: "mm",
    format: "a4",
  });

  const margin = 18;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - margin * 2;
  let cursorY = margin;

  // --- Helper Functions ---

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > pageHeight - margin - 10) {
      doc.addPage();
      cursorY = margin;
      drawHeader();
      return true;
    }
    return false;
  };

  const drawFooter = () => {
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(160, 174, 192); // slate-400
      doc.text(
        `END OF REPORT • IOD TASKFLOW INTERNAL SYSTEM • PAGE ${i} OF ${pageCount}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: "center" }
      );
    }
  };

  const drawHeader = () => {
    // System Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(82, 50, 236); // brand-purple
    doc.text("IOD TASKFLOW", margin, cursorY);
    
    // Main Title
    cursorY += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text("TASK REPORT", margin, cursorY);

    // Metadata Box (Right Aligned)
    const boxW = 50;
    const boxH = 14;
    const boxX = pageWidth - margin - boxW;
    const boxY = margin - 2;

    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.2);
    doc.roundedRect(boxX, boxY, boxW, boxH, 1, 1, "S");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text("REFERENCE ID", boxX + 3, boxY + 5);
    doc.text("ISSUANCE DATE", boxX + 3, boxY + 10);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(task?.reference || "N/A", boxX + boxW - 3, boxY + 5, { align: "right" });
    doc.text(new Date().toLocaleDateString(), boxX + boxW - 3, boxY + 10, { align: "right" });

    cursorY += 8;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, cursorY, margin + contentWidth, cursorY);
    cursorY += 12;
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(20);
    
    // Background tint for section header
    doc.setFillColor(248, 250, 252); // slate-50
    doc.rect(margin, cursorY - 5, contentWidth, 8, "F");
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59); // slate-800
    doc.text(title.toUpperCase(), margin + 2, cursorY);
    
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.3);
    doc.line(margin, cursorY + 3, margin + contentWidth, cursorY + 3);
    
    cursorY += 10;
  };

  const drawLabelValue = (label: string, value: string, x: number, width: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(label.toUpperCase(), x, cursorY);
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59); // slate-800
    const val = value || "—";
    const splitVal = doc.splitTextToSize(val, width - 4);
    doc.text(splitVal, x, cursorY + 4);
    return (splitVal.length * 4.5) + 6;
  };

  const drawWrappedText = (text: string, fontSize: number = 9, color: [number, number, number] = [51, 65, 85]) => {
    const val = text || "—";
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(val, contentWidth - 4);
    const height = lines.length * (fontSize * 0.5);
    ensureSpace(height + 4);
    doc.text(lines, margin + 2, cursorY);
    cursorY += height + 6;
  };

  // --- Start Rendering ---

  drawHeader();

  // 1. Metadata Summary Grid
  doc.setDrawColor(241, 245, 249); // slate-100
  doc.setFillColor(252, 252, 253);
  doc.roundedRect(margin, cursorY - 4, contentWidth, 32, 1, 1, "FD");

  const col1 = margin + 4;
  const col2 = margin + (contentWidth / 3) + 2;
  const col3 = margin + (2 * contentWidth / 3) + 2;

  const h1 = drawLabelValue("Primary Topic", task?.topic, col1, contentWidth / 3);
  drawLabelValue("Responsibility", task?.responsibility_name, col2, contentWidth / 3);
  drawLabelValue("Current Status", task?.status, col3, contentWidth / 3);
  
  cursorY += 14;
  
  drawLabelValue("Priority Level", task?.priority, col1, contentWidth / 3);
  drawLabelValue("Deadline", task?.deadline ? new Date(task.deadline).toLocaleDateString() : "—", col2, contentWidth / 3);
  drawLabelValue("Classification", "Internal / Automation", col3, contentWidth / 3);
  
  cursorY += 22;

  // 2. Task Summary
  drawSectionTitle("Task Summary");
  drawWrappedText(task?.summary);

  // 3. Instruction Window
  if (task?.instructions) {
    drawSectionTitle("Instruction Window");
    drawWrappedText(task.instructions);
  }

  // 4. Expert Guidance
  drawSectionTitle("Expert Guidance");
  if (task?.expertComments?.length) {
    task.expertComments.forEach((c: any) => {
      ensureSpace(15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`EXPERT: ${c.expert_name.toUpperCase()} • ${new Date(c.created_at).toLocaleString()}`, margin + 2, cursorY);
      cursorY += 4;
      drawWrappedText(c.content, 9, [51, 65, 85]);
      cursorY += 2;
    });
  } else {
    drawWrappedText("No expert guidance provided.");
  }

  // 5. Discussion History
  drawSectionTitle("Discussion History");
  if (task?.comments?.length) {
    task.comments.forEach((c: any) => {
      ensureSpace(15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${c.user_name.toUpperCase()} • ${new Date(c.created_at).toLocaleString()}`, margin + 2, cursorY);
      cursorY += 4;
      drawWrappedText(c.content, 9, [51, 65, 85]);
      cursorY += 2;
    });
  } else {
    drawWrappedText("No discussion history recorded.");
  }

  // 6. Documentation
  drawSectionTitle("Documentation Archive");
  
  const incoming = (task?.files || []).filter((f: any) => f.type === "Incoming");
  const submitted = (task?.files || []).filter((f: any) => f.type !== "Incoming");

  // Incoming Files Subsection
  const incomingSpaceNeeded = incoming.length ? 15 : 10;
  ensureSpace(incomingSpaceNeeded);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("INCOMING FILES", margin + 2, cursorY);
  cursorY += 5;
  
  if (incoming.length) {
    incoming.forEach((f: any) => {
      ensureSpace(8);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(`• ${f.original_name}`, margin + 4, cursorY);
      cursorY += 5;
    });
  } else {
    drawWrappedText("No incoming files.", 9);
  }

  cursorY += 4;
  
  // Submitted Work Subsection
  const submittedSpaceNeeded = submitted.length ? 15 : 10;
  ensureSpace(submittedSpaceNeeded);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("SUBMITTED PROOF / WORK", margin + 2, cursorY);
  cursorY += 5;
  
  if (submitted.length) {
    submitted.forEach((f: any) => {
      ensureSpace(8);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      doc.text(`• ${f.original_name} (${f.type})`, margin + 4, cursorY);
      cursorY += 5;
    });
  } else {
    drawWrappedText("No submitted files.", 9);
  }

  // Finalize
  drawFooter();
  doc.save(`TaskReport_${task.reference}.pdf`);
};
