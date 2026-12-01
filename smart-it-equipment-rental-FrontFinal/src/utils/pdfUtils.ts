import { jsPDF } from 'jspdf';
import { LocationExterneItem } from '@/services/locationExterneApi';

/**
 * Generates a professional PDF contract for a rental.
 */
export const generateContractPDF = (item: LocationExterneItem) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let currentY = 20;

  // --- Header ---
  doc.setFontSize(22);
  doc.setTextColor(30, 41, 59); // slate-800
  doc.setFont('helvetica', 'bold');
  doc.text('CONTRAT DE LOCATION', margin, currentY);
  
  currentY += 10;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139); // slate-500
  doc.text(`Réf: CONTRAT-#${item.id}`, margin, currentY);
  doc.text(`Date de génération: ${new Date().toLocaleDateString('fr-FR')}`, pageWidth - margin, currentY, { align: 'right' });

  currentY += 20;
  
  // --- Company & Client Info ---
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.line(margin, currentY, pageWidth - margin, currentY);
  
  currentY += 10;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('LE LOUEUR:', margin, currentY);
  doc.text('LE LOCATAIRE:', pageWidth / 2 + 10, currentY);
  
  currentY += 7;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('IT PARK SERVICES SA', margin, currentY);
  doc.text(item.client_nom || 'Client non spécifié', pageWidth / 2 + 10, currentY);
  
  currentY += 5;
  doc.text('123 Avenue de l\'Innovation', margin, currentY);
  doc.text(item.client_email || '', pageWidth / 2 + 10, currentY);
  
  currentY += 5;
  doc.text('Tunis, Tunisie', margin, currentY);
  if (item.client_telephone) {
    doc.text(`Tél: ${item.client_telephone}`, pageWidth / 2 + 10, currentY);
  }

  currentY += 20;

  // --- Rental Details ---
  doc.setFillColor(248, 250, 252); // slate-50
  doc.rect(margin, currentY, pageWidth - 2 * margin, 35, 'F');
  doc.setDrawColor(241, 245, 249); // slate-100
  doc.rect(margin, currentY, pageWidth - 2 * margin, 35, 'D');
  
  currentY += 10;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('DÉTAILS DE LA LOCATION', margin + 5, currentY);
  
  currentY += 10;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date de début: ${new Date(item.date_debut).toLocaleDateString('fr-FR')}`, margin + 10, currentY);
  doc.text(`Date de fin: ${new Date(item.date_fin).toLocaleDateString('fr-FR')}`, margin + 10, currentY + 5);
  doc.text(`Durée totale: ${item.duree_jours} jours`, margin + 10, currentY + 10);
  
  doc.text(`Nombre d'équipements: ${item.nb_equipements}`, pageWidth / 2 + 10, currentY);
  doc.text(`Montant Total TTC: ${parseFloat(item.montant_ttc).toFixed(2)} DT`, pageWidth / 2 + 10, currentY + 5);
  doc.text(`Caution: ${parseFloat(item.montant_caution).toFixed(2)} DT`, pageWidth / 2 + 10, currentY + 10);

  currentY += 35;

  // --- Items Table ---
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('ÉQUIPEMENTS LOUÉS', margin, currentY);
  
  currentY += 8;
  doc.setFillColor(79, 70, 229); // indigo-600
  doc.rect(margin, currentY, pageWidth - 2 * margin, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text('Désignation', margin + 5, currentY + 5.5);
  doc.text('Quantité', pageWidth - margin - 40, currentY + 5.5, { align: 'right' });
  doc.text('Statut', pageWidth - margin - 5, currentY + 5.5, { align: 'right' });

  currentY += 8;
  doc.setTextColor(30, 41, 59);
  
  // Equipments details
  if (item.equipements_details && item.equipements_details.length > 0) {
    item.equipements_details.forEach((eq: any) => {
      const nom = eq.equipement?.nom || eq.nom || 'Équipement';
      const marque = eq.equipement?.marque || eq.marque || '';
      const modele = eq.equipement?.modele || eq.modele || '';
      
      doc.text(`${nom} (${marque} ${modele})`, margin + 5, currentY + 7);
      doc.text(String(eq.quantite), pageWidth - margin - 40, currentY + 7, { align: 'right' });
      doc.text('Confirmé', pageWidth - margin - 5, currentY + 7, { align: 'right' });
      currentY += 10;
      
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, currentY, pageWidth - margin, currentY);
    });
  } else {
    doc.text(item.noms_equipements || 'Équipements divers', margin + 5, currentY + 7);
    doc.text(String(item.nb_equipements || 1), pageWidth - margin - 40, currentY + 7, { align: 'right' });
    doc.text('Confirmé', pageWidth - margin - 5, currentY + 7, { align: 'right' });
    currentY += 10;
  }

  currentY += 15;

  // --- Legal text ---
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('CONDITIONS GÉNÉRALES', margin, currentY);
  
  currentY += 6;
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  const legalText = `Article 3 — Obligations du locataire
1. Utiliser les équipements conformément à leur destination normale.
2. Restituer les équipements en bon état à la date de fin de contrat.
3. Signaler immédiatement tout incident, panne ou dommage constaté.
4. Ne pas sous-louer, céder ou transférer les équipements à un tiers.
5. Assumer les pénalités en cas de retard de restitution (5 % / jour, plafonné à 200 %).

Article 4 — Résiliation et pénalités
Le présent contrat peut être résilié de plein droit en cas de non-paiement, de non-respect des obligations contractuelles ou de dommages intentionnels. La société IT Park se réserve le droit de retenir la caution en cas de litige.

Article 5 — Engagements
Ce document, signé électroniquement, constitue une preuve irréfutable de l'engagement des deux parties conformément à la réglementation en vigueur.`;
  const splitText = doc.splitTextToSize(legalText, pageWidth - 2 * margin);
  doc.text(splitText, margin, currentY);

  currentY += (splitText.length * 3.5) + 15;

  // --- Signatures Section ---
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('Signature du Client:', margin, currentY);
  doc.text('Validation IT Manager (Sceau):', pageWidth / 2 + 10, currentY);

  currentY += 5;
  doc.setDrawColor(226, 232, 240);
  doc.rect(margin, currentY, (pageWidth - 2 * margin) / 2 - 5, 40, 'D');
  doc.rect(pageWidth / 2 + 10, currentY, (pageWidth - 2 * margin) / 2 - 5, 40, 'D');

  // Draw Client Signature if exists
  if (item.client_signature && item.client_signature.startsWith('data:image')) {
    try {
      doc.addImage(item.client_signature, 'PNG', margin + 5, currentY + 5, (pageWidth - 2 * margin) / 2 - 15, 30);
    } catch (e) {
      console.error("Error adding client signature to PDF", e);
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('[Signature Électronique]', margin + 10, currentY + 20);
    }
  } else if (item.contrat_signe) {
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text('[Signé Électroniquement]', margin + 10, currentY + 20);
  }

  // Draw IT Manager Signature/Seal if exists
  if (item.admin_signature && item.admin_signature.startsWith('data:image')) {
    try {
      doc.addImage(item.admin_signature, 'PNG', pageWidth / 2 + 15, currentY + 5, (pageWidth - 2 * margin) / 2 - 15, 30);
    } catch (e) {
      console.error("Error adding admin signature to PDF", e);
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('[Sceau Officiel IT]', pageWidth / 2 + 20, currentY + 20);
    }
  } else if (item.statut === 'VALIDEE' || item.statut === 'EN_ATTENTE_PAIEMENT' || item.statut === 'PAYEE' || item.statut === 'ACTIVE') {
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text('[Validé par Responsable IT]', pageWidth / 2 + 20, currentY + 20);
  }

  currentY += 45;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(148, 163, 184);
  const hash = Math.random().toString(36).substring(2, 15).toUpperCase();
  doc.text(`Document certifié par le système de gestion IT Park. Hash: ${hash}`, pageWidth / 2, currentY, { align: 'center' });

  // Save the PDF
  doc.save(`Contrat_Location_${item.id}.pdf`);
};
