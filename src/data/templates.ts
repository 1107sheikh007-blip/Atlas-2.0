export interface ClinicalTemplate {
  id: string;
  name: string;
  category: 'Radiology' | 'Pathology' | 'Cardiology';
  department: string;
  htmlContent: string;
  defaultImpression: string;
  defaultRecommendations: string;
}

export const CLINICAL_TEMPLATES: ClinicalTemplate[] = [
  {
    id: 'tpl-xray-chest',
    name: 'Digital X-Ray Chest (PA View)',
    category: 'Radiology',
    department: 'Digital Radiography',
    htmlContent: `
      <h3>DIGITAL RADIOGRAPHY - CHEST PA VIEW</h3>
      <p><strong>Clinical Indication:</strong> Persistent cough, breathlessness for 4 days. Rule out pulmonary consolidation.</p>
      <hr/>
      <h4>FINDINGS:</h4>
      <ul>
        <li><strong>Trachea:</strong> Centrally placed with normal caliber and bifurcation.</li>
        <li><strong>Lungs:</strong> Both lung fields are <mark style="background-color: #fef08a;">clear with normal vascular markings</mark>. No focal parenchymal consolidation, cavitation, or active Koch's lesion seen.</li>
        <li><strong>Pleura & Angles:</strong> Bilateral costophrenic and cardiophrenic angles are sharp and clear. No evidence of pleural effusion or pneumothorax.</li>
        <li><strong>Cardiac Silhouette:</strong> Normal in size and configuration. Cardiothoracic (CT) ratio is within normal physiological limits (<strong>&lt; 50%</strong>).</li>
        <li><strong>Hila & Mediastinum:</strong> Bilateral hila appear normal in size and density. Mediastinal contours are unremarkable.</li>
        <li><strong>Bony Thorax & Soft Tissues:</strong> Visualized thoracic cage, ribs, clavicles, and soft tissues demonstrate normal morphology. No fractures or lytic lesions.</li>
      </ul>
    `,
    defaultImpression: 'No significant acute cardiopulmonary abnormality detected on current PA view radiograph.',
    defaultRecommendations: 'Clinical correlation recommended. Repeat examination if symptoms persist.'
  },
  {
    id: 'tpl-usg-abdomen',
    name: 'Ultrasound (USG) Whole Abdomen & Pelvis',
    category: 'Radiology',
    department: 'Sonography / USG',
    htmlContent: `
      <h3>ULTRASONOGRAPHY OF WHOLE ABDOMEN & PELVIS</h3>
      <p><strong>Clinical Indication:</strong> Epigastric pain, dyspepsia.</p>
      <hr/>
      <h4>ORGAN SPECIFIC FINDINGS:</h4>
      <ul>
        <li><strong>LIVER:</strong> Normal in size (13.4 cm). Normal parenchymal echotexture with smooth surface margins. Intrahepatic biliary radicals (IHBR) are not dilated. No focal space occupying lesion (SOL) detected. Portal vein diameter is normal (9.8 mm).</li>
        <li><strong>GALL BLADDER:</strong> Well distended with thin, uniform walls (2.1 mm). <mark style="background-color: #bbf7d0;">Lumen is anechoic with no evidence of calculus</mark>, sludge, or polyp. Common Bile Duct (CBD) is normal in caliber (4.2 mm).</li>
        <li><strong>PANCREAS:</strong> Visualized head, body, and tail appear normal in size and homogenous echotexture. Pancreatic duct is not dilated.</li>
        <li><strong>SPLEEN:</strong> Normal in size (9.6 cm) and uniform echogenicity. No focal lesion or splenomegaly. Splenic vein is normal.</li>
        <li><strong>KIDNEYS:</strong> 
          <br/>• <em>Right Kidney:</em> Measures 9.8 x 4.2 cm. Normal cortical thickness (14 mm) and preserved corticomedullary differentiation. No calculus, hydronephrosis, or mass lesion.
          <br/>• <em>Left Kidney:</em> Measures 10.1 x 4.4 cm. Normal cortical thickness (15 mm). No hydronephrosis or nephrolithiasis.
        </li>
        <li><strong>URINARY BLADDER:</strong> Adequately distended with regular, thin walls. No intravesical calculus, diverticulum, or mass lesion seen. Pre-void volume: 280 ml, Post-void residual: 12 ml (insignificant).</li>
        <li><strong>RETROPERITONEUM / BOWEL:</strong> No retroperitoneal or mesenteric lymphadenopathy. No free fluid / ascites seen in peritoneal or pelvic cavity.</li>
      </ul>
    `,
    defaultImpression: 'Normal ultrasound examination of the whole abdomen and pelvis. No sonological evidence of cholelithiasis, nephrolithiasis, or organomegaly.',
    defaultRecommendations: 'Correlate with clinical and biochemical parameters.'
  },
  {
    id: 'tpl-mri-brain',
    name: 'MRI Brain (Plain + Contrast Screen)',
    category: 'Radiology',
    department: 'Magnetic Resonance Imaging (1.5T / 3.0T)',
    htmlContent: `
      <h3>MAGNETIC RESONANCE IMAGING (MRI) - BRAIN</h3>
      <p><strong>Protocol:</strong> Axial T1, T2, FLAIR, DWI, ADC, Coronal T2, Sagittal T1 & SWI sequences.</p>
      <hr/>
      <h4>DETAILED FINDINGS:</h4>
      <ul>
        <li><strong>Brain Parenchyma:</strong> Cerebral hemispheres reveal normal gray-white matter differentiation. No focal areas of altered signal intensity noted in cortex or subcortical white matter.</li>
        <li><strong>Diffusion Weighted Imaging (DWI):</strong> <mark style="background-color: #fed7aa;">No evidence of acute diffusion restriction</mark> or cytotoxic edema to suggest acute infarct.</li>
        <li><strong>Vascular / SWI:</strong> No blooming on Gradient/SWI images to suggest micro-hemorrhage or cavernoma. Major intracranial flow voids are preserved.</li>
        <li><strong>Ventricular System:</strong> Lateral, third, and fourth ventricles are normal in size, shape, and symmetry for age. Basal cisterns and cortical sulci are within normal limits.</li>
        <li><strong>Midline Structures:</strong> Corpus callosum, basal ganglia, thalamus, brainstem, and cerebellar hemispheres show normal morphology and signal intensity. Midline shift is absent.</li>
        <li><strong>Sella & Orbits:</strong> Sellar, parasellar regions, pituitary gland, and bilateral orbits appear unremarkable.</li>
        <li><strong>Paranasal Sinuses & Mastoids:</strong> Visualized paranasal sinuses and mastoid air cells show clear aeration without mucosal thickening.</li>
      </ul>
    `,
    defaultImpression: 'Normal MRI Brain study. No evidence of acute ischemic stroke, intracranial hemorrhage, mass effect, or demyelinating pathology.',
    defaultRecommendations: 'Follow up as clinically indicated.'
  },
  {
    id: 'tpl-cbc-pathology',
    name: 'Complete Blood Count (CBC) with ESR & Indices',
    category: 'Pathology',
    department: 'Hematology',
    htmlContent: `
      <h3>HAEMATOLOGY REPORT - COMPLETE BLOOD COUNT (CBC)</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Test Parameter</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Reference Range</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Haemoglobin (Hb)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; color: #0284c7; font-weight: bold;">14.2</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">g/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">13.0 - 17.0 (Male)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Total Leucocyte Count (TLC)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">7,400</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">cells/cu.mm</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">4,000 - 11,000</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>RBC Count</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">4.85</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mil/cu.mm</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">4.50 - 5.50</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Platelet Count</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">245,000</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">/cu.mm</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">150,000 - 450,000</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Neutrophils</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">62</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">%</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">40 - 70</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Lymphocytes</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">30</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">%</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">20 - 40</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Eosinophils</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">04</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">%</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">01 - 06</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Monocytes</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">04</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">%</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">02 - 08</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>ESR (Westergren Method)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">12</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mm at 1st hr</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0 - 15 (Male)</td>
          </tr>
        </tbody>
      </table>
      <p style="margin-top: 10px;"><strong>Peripheral Blood Smear:</strong> RBCs are normocytic and normochromic. WBC morphology is normal. Platelets adequate on smear.</p>
    `,
    defaultImpression: 'Normocytic Normochromic blood picture. Hemogram parameters within reference biological intervals.',
    defaultRecommendations: 'Please correlate with clinical presentation.'
  },
  {
    id: 'tpl-lipid-profile',
    name: 'Lipid Profile Screen (Cardiovascular Risk)',
    category: 'Pathology',
    department: 'Clinical Biochemistry',
    htmlContent: `
      <h3>BIOCHEMISTRY REPORT - LIPID PROFILE (FASTING)</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Parameter</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Result</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Desirable Range</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Total Cholesterol</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">184</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 200 (Desirable)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Triglycerides</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">138</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 150 (Normal)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>HDL Cholesterol (Good)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; color: #16a34a; font-weight: bold;">48</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&gt; 40 (Male), &gt; 50 (Female)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>LDL Cholesterol (Calculated)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">108</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 100 (Optimal)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>VLDL Cholesterol</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">27.6</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 30</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Total Chol / HDL Ratio</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">3.83</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Ratio</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">3.3 - 4.4</td>
          </tr>
        </tbody>
      </table>
    `,
    defaultImpression: 'Lipid profile parameters within desirable reference limits.',
    defaultRecommendations: 'Maintain healthy diet and regular cardiovascular exercise routine.'
  },
  {
    id: 'tpl-lft-biochem',
    name: 'Liver Function Test (LFT) Complete Panel',
    category: 'Pathology',
    department: 'Biochemistry',
    htmlContent: `
      <h3>LIVER FUNCTION TEST (LFT)</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Investigation</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Result</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Biological Reference</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Bilirubin - Total</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">0.85</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0.2 - 1.2</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Bilirubin - Direct</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0.22</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0.0 - 0.3</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>SGOT / AST</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">28.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">U/L</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">10 - 40</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>SGPT / ALT</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">32.4</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">U/L</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">10 - 45</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Alkaline Phosphatase (ALP)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">96.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">U/L</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">40 - 130</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Total Protein</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">7.4</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">g/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">6.4 - 8.3</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Serum Albumin</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">4.5</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">g/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">3.5 - 5.0</td>
          </tr>
        </tbody>
      </table>
    `,
    defaultImpression: 'Hepatic enzymes and synthetic liver functions are within normal physiological range.',
    defaultRecommendations: 'Correlate clinically.'
  },
  {
    id: "tpl-usg-kub-female",
    name: "USG KUB & PELVIS FEMALE",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3>SONOGRAPHY - KUB & PELVIS (FEMALE)</h3>
<ul>
  <li><strong>Kidneys:</strong> Both kidneys are normal in size, position, shape, and cortical echogenicity. Corticomedullary differentiation is well preserved. No evidence of renal calculus, hydronephrosis, or focal mass lesion. Pelvicalyceal systems are undilated bilaterally.</li>
  <li><strong>Ureters:</strong> Both ureters are undilated without acoustic shadowing or calculus.</li>
  <li><strong>Urinary Bladder:</strong> Well distended with smooth mucosal contours and uniform wall thickness. Luminal contents are completely anechoic. No vesical calculus, diverticulum, or mass lesion.</li>
  <li><strong>Pelvic Organs:</strong> Visualized uterus is normal in size and uniform myometrial echotexture. Bilateral ovaries and adnexa appear unremarkable. No adnexal cyst or free pelvic fluid in P.O.D.</li>
</ul>`,
    defaultImpression: "Normal ultrasound examination of KUB & Pelvis in female patient. No evidence of nephrolithiasis, obstructive uropathy, or pelvic mass.",
    defaultRecommendations: "Clinical correlation recommended."
  },
  {
    id: "tpl-ap-obs-anomaly-scan",
    name: "OBSTETRIC ANOMALY SCAN (LEVEL II / TARGET SCAN)",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>OBSTETRIC ANOMALY SCAN</strong></u></h3>
<p></p>
<p>Clinical LMP:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Avg. Gestation: … Wks … Days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Clinical EDD:</p>
<p></p>
<p>Single live intrauterine fetus seen with <strong>Changing presentation</strong> at the time of scanning.</p>
<p>Fetal cardiac activity is regular <strong>( FHR =  bpm )</strong>. Fetal movements are normal.</p>
<p><strong>Placenta is&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;with grade " " maturity. Liquor is adequate.</strong></p>
<p></p>
<p><strong><u>The fetal growth parameters are as follow&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:</u></strong></p>
<p></p>
<table><tbody>
<tr>
<th><p>Parameters</p></th>
<th><p>Value (cm)</p></th>
<th><p>Weeks</p></th>
<th><p>Days</p></th>
</tr>
<tr>
<td><p>Bi-parietal Diameter:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Head Circumference:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Abdominal Circumference:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Femoral Length:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Tibial Length:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Humerus Length:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Ulnar Length:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Outer Orbital Distance:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p>Transverse Cerebellar Distance:</p></td>
<td><p>cm</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>Average gestation by USG:  wks  days +/- 1 wk</strong></p>
<p><strong>EDD [USG]:</strong></p>
<p><strong>Fetal weight:  grams +/-  grams (10 %)</strong></p>
<p></p>
<p><strong><u>FETAL MORPHOLOGY:</u></strong></p>
<p><strong><u>FETAL CNS</u></strong></p>
<p>Fetal skull bones are normal.</p>
<p>Midline echo is seen.</p>
<p></p>
<p>Cavum Septum pellucidum (CSP) is visualized</p>
<p>The atriums of the lateral ventricles are normal. (Normal: &lt;10 mm)</p>
<p>Trans cerebellar diameter measures … cm</p>
<p>Cisterna magna measures mm and is normal. (Normal = 2-11 mm)</p>
<p></p>
<p><strong><u>FETAL SPINE</u></strong></p>
<p>Fetal spine appears grossly normal.</p>
<p>Curvatures appear normal.</p>
<p>Skin cover over the vertebrae is seen.</p>
<p></p>
<p><strong><u>FETAL FACE</u></strong></p>
<p>Facial profile appears normal.</p>
<p>Nasal bone seen.</p>
<p>Outer orbital diameter (OOD) = … cm</p>
<p>Visualized orbits, lips and mandible appear normal.</p>
<p></p>
<p><strong><u>FETAL NECK</u></strong></p>
<p>Cystic/ solid lesion not seen.</p>
<p></p>
<p><strong><u>FETALTHORAX</u></strong></p>
<p>Cardiac is four chambered.</p>
<p><strong><u>Cardiac apex is to the left.</u></strong></p>
<p>Cardiac outflow tracts (LVOT and RVOT) appear normal.</p>
<p>The lungs are echogenic and normal. No e/o diaphragmatic hernia / pleural or pericardial effusion.</p>
<p>The diaphragm appears normal.</p>
<p>Situs normal.</p>
<p></p>
<p><strong><u>FETALABDOMEN</u></strong></p>
<p>The fetal stomach bubble appears normal and seen on the left side.</p>
<p>Right kidney is visualized and appears normal. No significant calyceal dilatation.</p>
<p></p>
<p>Left kidney is visualized and appears normal. No significant calyceal dilatation.</p>
<p>Urinary bladder is visualized.</p>
<p>Anterior abdominal wall is intact.</p>
<p></p>
<p><strong><u>FETAL EXTREMITIES</u></strong></p>
<p>The limbs are normal to the visible extent at the time of study.</p>
<p>Length of long bones of all 4 limbs corresponding to gestational age.</p>
<p><strong><u>Anomalies of toes and fingers cannot be entirely ruled out.</u></strong></p>
<p></p>
<p><strong><u>UMBILICAL CORD</u></strong></p>
<p><strong><u>Triple vessel and shows normal vascularity.</u></strong></p>
<p><strong><u>PI of bilateral uterine arteries are 0.95 &amp; 0.86 on right &amp; left side respectively and are normal for gestational age.</u></strong></p>
<p><strong>Cervical length</strong> is normal = … cm</p>
<p></p>
<p><strong>IMPRESSION:</strong></p>
<p><strong>SINGLE LIVE INTRAUTERINE FETUS OF MGA&nbsp;&nbsp;&nbsp;&nbsp;WKS&nbsp;&nbsp;&nbsp;&nbsp;DAYS WITH CHANGING PRESENTATION AT THE TIME OF SCANNING.</strong></p>
<p><strong>NO SONOLOGICALLY DETECTABLE ANOMALIES SEEN AT PRESENT.</strong></p>
<p><strong>FETAL ECHOCARDIOGRAPHY IS ADVISED TO RULE OUT CARDIAC ANOMALIES.</strong></p>
<p></p>
<p><strong>Please note that all anomalies cannot be detected all the times due to various technical and circumstantial reasons like gestation period, fetal position, quantity of liquor, fetal movements, maternal abdominal wall thickness and tissue echogenicity. Therefore, All Congenital anomalies CANNOT BE DETECTED BY ULTRASONOGRAPHY esp. cardiac, ear, spina bifida occulta, Mental retardation, metabolic anomalies. Fetal cardiac Doppler is done separately to rule out cardiac anomalies.</strong></p>
<p></p>
<p><strong>PCPNDT Declaration:</strong> In compliance with the PCPNDT Act, fetal sex has neither been determined nor disclosed to anyone during or after this ultrasonography examination.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-echo-normal-formate-dr-arpit-sir",
    name: "ECHO NORMAL FORMATE DR ARPIT SIR",
    category: "Cardiology",
    department: "2D Echocardiography",
    htmlContent: `<h3 style="text-align: center;"><u><strong>ECHOCARDIOGRAPHY REPORT</strong></u></h3>
<p></p>
<p><strong>Interpretations :</strong></p>
<p><strong>NORMAL SIZED CARDIAC CHAMBER</strong></p>
<p><strong>NO LV RWMA AT REST</strong></p>
<p><strong>LVEF : 62 %</strong></p>
<p><strong>NORMAL CARDIAC  VALVES</strong></p>
<p><strong>MILD TR WITH PASP 35 mmHg</strong></p>
<p><strong>2D ECHOCARDIOGRAPHY STUDY :</strong></p>
<p><strong>Mitral valve normal, No evidence of mitral valve prolapse / SAM. Aortic valve has three cusps and are not thickened and closure line is central. The opening of aortic valve is not restricted. Movement of septum, anterior, posterior , inferior wall is normal. Global LVEF : 62 % Aorta and pulmonary arteries are normal Intertrial and  interventricular septum are intact.</strong></p>
<p><strong>MODE MEASUREMENTS :</strong></p>
<table><tbody>
<tr>
<th><p></p></th>
<th><p>VALUES</p></th>
<th><p>NORMAL RANGE</p></th>
</tr>
<tr>
<td><p>Left atrium (ed)</p></td>
<td><p>2.8</p></td>
<td><p>2-4 cms</p></td>
</tr>
<tr>
<td><p>Aorta  Root Diameter (ed)</p></td>
<td><p>2.0</p></td>
<td><p>2-4 cm</p></td>
</tr>
<tr>
<td><p>LV Dimension Diastole</p><p>Systole</p></td>
<td><p>3.5</p><p>2.4</p></td>
<td><p>3.5 – 5.6 cms</p><p>2.4 cms</p></td>
</tr>
<tr>
<td><p>LV Posterior Wall Diastole</p><p>Systole</p></td>
<td><p>0.9</p><p>1.3</p></td>
<td><p>0.6 – 1.2 cms</p><p>0.9-1.6 cms</p></td>
</tr>
<tr>
<td><p>IVS Diastole</p><p>Systole</p></td>
<td><p>1.0</p><p>1.7</p></td>
<td><p>0.6  - 1.2  cms</p><p>0.9 – 1.6 cms</p></td>
</tr>
<tr>
<td><p>Ejection Fraction</p></td>
<td><p>62 %</p></td>
<td><p>50 – 80 %</p></td>
</tr>
</tbody></table>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-echo-normal-report",
    name: "ECHO NORMAL REPORT (2D ECHOCARDIOGRAPHY)",
    category: "Cardiology",
    department: "2D Echocardiography",
    htmlContent: `<h3 style="text-align: center;"><u><strong>ECHOCARDIOGRAPHY REPORT</strong></u></h3>
<p><strong>M MODE DIMENSIONS</strong></p>
<table data-borderless="true"><tbody>
<tr>
<td><p>Aorta</p></td>
<td><p>: 2.5 cm</p></td>
<td><p>IVS (d)</p></td>
<td><p>: 0.8 cm</p></td>
</tr>
<tr>
<td><p>Left atrium</p></td>
<td><p>: 2.6 cm</p></td>
<td><p>IVS (s)</p></td>
<td><p>: 1.2 cm</p></td>
</tr>
<tr>
<td><p>LVPW (d)</p></td>
<td><p>: 0.9 cm</p></td>
<td><p>LVID (d)</p></td>
<td><p>: 3.7 cm</p></td>
</tr>
<tr>
<td><p>LVPW (s)</p></td>
<td><p>: 1.3 cm</p></td>
<td><p>LVID (s)</p></td>
<td><p>: 2.5 cm</p></td>
</tr>
<tr>
<td><p>RVID (d)</p></td>
<td><p>:</p></td>
<td><p>MPA</p></td>
<td><p>:</p></td>
</tr>
<tr>
<td><p>LVEF</p></td>
<td><p>: 65 %</p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>CHAMBERS</strong></p>
<table data-borderless="true"><tbody>
<tr>
<td><p>Left atrium</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Left atrial appendage</p></td>
<td><p>: Visualized/clear</p></td>
</tr>
<tr>
<td><p>Left ventricle</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Aorta</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>IVC</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Right Atrium</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Right ventricle</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Pulmonary artery</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Inter ventricular septum</p></td>
<td><p>: Intact</p></td>
</tr>
<tr>
<td><p>IVS motion</p></td>
<td><p>: Normal</p></td>
</tr>
<tr>
<td><p>Inter atrial septum</p></td>
<td><p>: Intact</p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>VALVES:</strong></p>
<table data-borderless="true"><tbody>
<tr>
<td><p></p></td>
<td><p>Morphology</p></td>
<td><p>Ante grade flow</p></td>
<td><p>Regurgitation</p></td>
</tr>
<tr>
<td><p>Pulmonary</p></td>
<td><p>Normal</p></td>
<td><p>V (max) = 0.97 m/s</p></td>
<td><p>NO PR</p></td>
</tr>
<tr>
<td><p>Aortic</p></td>
<td><p>Normal</p></td>
<td><p>V (max) = 1.22 m/s</p></td>
<td><p>NO AR</p></td>
</tr>
<tr>
<td><p>Mitral</p></td>
<td><p>AML: Normal</p><p>PML Normal</p></td>
<td><p>E wave = 0.73 m/s</p><p>A wave = 0.47 m/s</p><p>E/A ratio &gt; 1</p><p>DT = 141 ms</p></td>
<td><p>TRIVIAL MR</p></td>
</tr>
<tr>
<td><p>Tricuspid</p></td>
<td><p>Normal</p></td>
<td><p>V (max) = 2.34 m/s (21 mmHg)</p></td>
<td><p>TRIVIAL TR</p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>RWMA :</strong> NONE.</p>
<p><strong>PERICARDIUM :</strong> NORMAL.</p>
<p><strong>Wilkin&#39;s Score:</strong> &nbsp;&nbsp; Rigidity &nbsp;&nbsp;&nbsp; calcification &nbsp;&nbsp;&nbsp; Thickness &nbsp;&nbsp;&nbsp; subvalvular</p>
<p><strong>REMARKS:</strong></p>
<p>Echogenicity good. Echo window good.</p>
<p><strong>FINAL IMPRESSION:</strong></p>
<p>NORMAL VALVULAR ECHOES AND CHAMBER DIMENSIONS.</p>
<p>NO RWMA.</p>
<p>TRIVIAL MR, TRIVIAL TR (PASP 26 mmHg).</p>
<p>NORMAL LV SYSTOLIC FUNCTION.</p>
<p>LVEF 65 %.</p>
<p>NO CLOT / VEGETATION / EFFUSION.</p>
<p></p>
<p>Please correlate clinically &amp; with other investigations.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-lower-limb-artrial-and-venous-both",
    name: "LOWER LIMB ARTERIAL AND VENOUS BOTH",
    category: "Radiology",
    department: "Color Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>COLOR SPECTRAL DOPPLER BILATERAL LOWER LIMB ARTERIAL AND VENOUS SYSTEM</strong></u></h3>
<p></p>
<p>B - Mode &amp; colour doppler study of arterial and venous system of lower limb performed with high frequency (7 to 11 MHz) linear probe.</p>
<p></p>
<p><strong>Findings –</strong></p>
<p></p>
<p><strong>ARTERIAL-</strong></p>
<p></p>
<p>Bilateral CFA, SFA, DFA, popliteal artery, ATA &amp; DPA show normal triphasic flow with normal PSV.</p>
<p></p>
<p>No significant stenosis seen upto DPA and distal PTA.</p>
<p></p>
<p>No evidence of thrombus/ plaque.</p>
<p></p>
<p><strong>VENOUS -</strong></p>
<p></p>
<p>Bilateral CFV, SFV, DFV, Popliteal, ATV, PTV, Peroneal were assessed.</p>
<p></p>
<p>All these vessels shows normal flow on color doppler and are normally compressible.</p>
<p></p>
<p>Bilateral GSV appear normal in course and caliber. Bilateral SFJ is competent.</p>
<p>Bilateral SSV appears normal in course and caliber. Bilateral SPJ is competent normal.</p>
<p></p>
<p><strong>Impression:- Normal Bilateral lower limb arterial and venous doppler study .</strong></p>
<p></p>
<p><em>ADV.- clinical correlation and further evaluation suggested.</em></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-color-doppler-lower-limb-venous-system-4",
    name: "COLOR DOPPLER LOWER LIMB VENOUS SYSTEM (2)",
    category: "Radiology",
    department: "Color Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>COLOR SPECTRAL DOPPLER BILATERAL LOWER LIMB VENOUS SYSTEM</strong></u></h3>
<p></p>
<p>B - Mode &amp; colour doppler study of venous system of lower limb performed with high frequency (7 to 11 MHz) linear probe.</p>
<p></p>
<p>Bilateral CFV, SFV, DFV, Popliteal, ATV, PTV, Peroneal were assessed.</p>
<p></p>
<p>All these vessels shows normal flow on color doppler and are normally compressible.</p>
<p></p>
<p>Bilateral GSV appear normal in course and caliber. Bilateral SFJ is competent.</p>
<p></p>
<p>Bilateral SSV appears normal in course and caliber. Bilateral SPJ is competent normal.</p>
<p></p>
<p><strong>Impression:- Normal Bilateral lower limb venous doppler study .</strong></p>
<p></p>
<p><em>ADV.- clinical correlation and further evaluation suggested..</em></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-color-doppler-lower-limb-venous-system",
    name: "USG COLOR DOPPLER LOWER LIMB VENOUS SYSTEM",
    category: "Radiology",
    department: "Color Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>COLOR SPECTRAL DOPPLER BILATERAL LOWER LIMB VENOUS SYSTEM</strong></u></h3>
<p></p>
<p>B - Mode &amp; colour doppler study of venous system of lower limb performed with high frequency (7 to 11 MHz) linear probe.</p>
<p></p>
<p>Bilateral  CFV, SFV, DFV, Popliteal, ATV, PTV, Peroneal were assessed.</p>
<p></p>
<p>All these vessels shows normal flow on color doppler and are normally compressible.</p>
<p></p>
<p>Bilateral  GSV appear normal in course and caliber. Bilateral SFJ is competent.</p>
<p></p>
<p>Bilateral  SSV appears normal in course and caliber. Bilateral SPJ is competent normal.</p>
<p></p>
<p><strong>Impression:- Normal Bilateral lower limb venous doppler study .</strong></p>
<p></p>
<p><em>ADV.- clinical correlation and further evaluation suggested..</em></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-pseudo-gynecomastia",
    name: "PSEUDO GYNECOMASTIA",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY – LOCAL REGION</strong></u></h3>
<p></p>
<p>No focal lesion seen in bilateral anterior chest wall region.</p>
<p></p>
<p><strong>Bilateral retroareolar region appears normal, however uniformly mildly thickened fatty plane noted likely pseudo gynecomastia.</strong></p>
<p></p>
<p>No e/o any subareolar hypoechoic nodule, disc or fan shaped glandular tissue noted.</p>
<p></p>
<p>No e/o any fibrofatty or glandular proliferation noted.</p>
<p></p>
<p>No evidence of solid / cystic lesion noted.</p>
<p></p>
<p>No evidence of any collection/abscess noted.</p>
<p></p>
<p>No evidence of any inflammation &amp; soft tissue thickening.</p>
<p></p>
<p><strong><u>Advice - Clinical correlation and further evaluation suggested</u></strong><u>.</u></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-transcranial",
    name: "TRANSCRANIAL USG",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>TRANSCRANIAL USG</strong></u></h3>
<p></p>
<p>Cerebral hemispheres are symmetrical with normal echotexture.</p>
<p>No germinal matrix / intraventricular hemorrhage seen.</p>
<p>Ventricular system normal in size and configuration.</p>
<p>Periventricular white matter appears normal.</p>
<p>Midline structures are central.</p>
<p>Posterior fossa structures are normal.</p>
<p>No extra axial colletion.</p>
<p></p>
<p>Impression:- No remarkable abnormalities.</p>
<p></p>
<p> Advice -&nbsp;&nbsp;&nbsp;&nbsp;Clinical correlation.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-twing-obst-growth-scan",
    name: "TWIN OBSTETRIC GROWTH SCAN",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>OBSTETRIC SONOGRAPHY</strong></u></h3>
<p></p>
<p><strong>LMP-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA BY LMP-&nbsp;&nbsp;&nbsp;&nbsp;weeks  days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD BY LMP –</strong></p>
<p></p>
<p><strong>Gravid uterus reveal twin live fetuses with fetus A in transverse presentation and fetus B is cephalic (at present scan) lie with following parameters (monochronic diamniotic)</strong></p>
<p>Fetus A  is towards maternal right.</p>
<p></p>
<p style="text-align: center;"><strong><u>FETUS –A</u></strong></p>
<table><tbody>
<tr>
<td><p>BPD</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>HC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>AC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>FL</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
</tbody></table>
<p><strong>MGA:  wks day</strong></p>
<p></p>
<p>Fetal cardiac activity is seen &amp; is regular<strong> FHR –  Bpm.</strong> Fetal movements are seen.</p>
<p>Placenta <strong>is anterior more towards right &amp; grade II </strong>is away from os. Internal os is closed.</p>
<p>Estimated fetal Wt. :<strong>  </strong> gm ( +/- grms)</p>
<p></p>
<p style="text-align: center;"><strong><u>FETUS – B</u></strong></p>
<p></p>
<table><tbody>
<tr>
<td><p>BPD</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>HC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>AC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>FL</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>MGA :&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;day</strong></p>
<p></p>
<p>Fetal cardiac activity is seen &amp; is regular<strong> FHR –  Bpm.</strong> Fetal movements are seen.</p>
<p>.</p>
<p>Placenta <strong>is anterior more towards right &amp; grade II </strong>is away from os. Internal os is closed.</p>
<p></p>
<p>Estimated fetal Wt. : <strong>&nbsp;&nbsp;&nbsp;&nbsp;gm</strong> ( +/- grms)</p>
<p></p>
<p>Amniotic fluid is adequate for gestational age. (AFI –  cm).</p>
<p>Cervical length is normal 4 cm.</p>
<p></p>
<p><strong>EDD by USG –</strong></p>
<p></p>
<p><strong>IMPRESSION:-</strong></p>
<p></p>
<p><strong>Twin live intrauterine fetuses of about  weeks day (+/-  week) (FETUS –A MATERNAL RIGHT) and&nbsp;&nbsp;&nbsp;&nbsp;weeks&nbsp;&nbsp;&nbsp;&nbsp;day (+/-  week)  (FETUS –B  MATERNAL LEFT )  gestational age.</strong></p>
<p><strong>Advice follow up.</strong></p>
<p><strong>This is not anomaly scan.</strong></p>
<p></p>
<p>(It must be noted that detailed fetal anatomy may not always be visible due to technical</p>
<p>difficulties related to fetal position, amniotic fluid volume, fetal movement and abdominal</p>
<p>wall thickness . Therefore all fetal anomalies may not necessarily be detected at every examination).</p>
<p></p>
<p> I, <strong>Dr  </strong>declare that while conducting USG on <strong>MRS  </strong>I have neither detected nor disclosed the sex of her fetus to anybody in any manner.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-twins-obst-doppler",
    name: "TWIN OBSTETRICS COLOR DOPPLER",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>COLOR DOPPLER OBSTETRICS SONOGRAPH</strong></u></h3>
<p><strong>LMP-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA BY LMP-&nbsp;&nbsp;&nbsp;&nbsp;weeks  days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD BY LMP –</strong></p>
<p><u>Gravid uterus reveal </u><strong><u>twin live</u></strong><u> fetuses with fetus A in </u><strong><u>cephalic</u></strong><u> presentation and  fetus B is </u><strong><u>transverse</u></strong><u> lie with following parameters:</u></p>
<p style="text-align: center;"><strong><u>FETUS –A (MATERNAL LEFT)</u></strong></p>
<table><tbody>
<tr>
<td><p>BPD</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>HC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>AC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>FL</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
</tbody></table>
<p><strong>MGA :  wks&nbsp;&nbsp;&nbsp;&nbsp;day</strong></p>
<p>Fetal cardiac activity is seen &amp; is regular<strong> FHR – Bpm.</strong> Fetal movements are seen.</p>
<p>Amniotic fluid is adequate <strong>(AFI  -  cm).</strong></p>
<p>Placenta <strong>is &amp; grade II </strong>is away from os. Internal os is closed.</p>
<p>Cervical length is normal.</p>
<p></p>
<p>Estimated fetal Wt. :<strong>&nbsp;&nbsp;&nbsp;&nbsp;gm</strong> ( +/- grms)</p>
<p style="text-align: center;"><strong><u>FETUS – B (MATERNAL RIGHT)</u></strong></p>
<table><tbody>
<tr>
<td><p>BPD</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>HC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>AC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>FL</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
</tbody></table>
<p><strong>MGA :&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;day</strong></p>
<p>Fetal cardiac activity is seen &amp; is regular<strong> FHR –  Bpm.</strong> Fetal movements are seen.</p>
<p>Amniotic fluid is adequate <strong>(AFI  -  cm) .</strong></p>
<p>Placenta <strong>is Anterior &amp; grade II </strong>is away from os. Internal os is closed.</p>
<p></p>
<p>Estimated fetal Wt. : <strong>&nbsp;&nbsp;&nbsp;&nbsp;gm</strong> ( +/- grms)</p>
<p><strong>DOPPLER</strong></p>
<p>Uterine, umbilical &amp; middle cerebral arteries reveal normal wave form &amp; indices</p>
<p>for gestational age.</p>
<p><strong>Maternal –</strong></p>
<table><tbody>
<tr>
<th><p>Uterine Rt :-</p></th>
<th><p></p></th>
<th><p></p></th>
<th><p>Normal</p></th>
</tr>
<tr>
<td><p>Lt :-</p></td>
<td><p></p></td>
<td><p></p></td>
<td><p>Normal</p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>Fetus –A</strong></p>
<table><tbody>
<tr>
<th><p></p></th>
<th><p>PI</p></th>
<th><p>RI</p></th>
<th><p>Percentile</p></th>
</tr>
<tr>
<td><p>Umbilical</p></td>
<td><p></p></td>
<td><p></p></td>
<td><p>Normal</p></td>
</tr>
<tr>
<td><p>Middle cerebral artery</p></td>
<td><p></p></td>
<td><p>0.70</p></td>
<td><p>Normal</p></td>
</tr>
</tbody></table>
<p><strong>CPR:  , (Normal)</strong></p>
<p><strong>Ductus venous show normal flow and spectrum.</strong></p>
<p><strong>Umbilical vein show normal flow.</strong></p>
<p><strong>Fetus - B</strong></p>
<table><tbody>
<tr>
<th><p></p></th>
<th><p>PI</p></th>
<th><p>RI</p></th>
<th><p>Percentile</p></th>
</tr>
<tr>
<td><p>Umbilical</p></td>
<td><p></p></td>
<td><p></p></td>
<td><p>Normal</p></td>
</tr>
<tr>
<td><p>Middle cerebral artery</p></td>
<td><p></p></td>
<td><p></p></td>
<td><p>Normal</p></td>
</tr>
</tbody></table>
<p><strong>CPR:&nbsp;&nbsp;&nbsp;&nbsp;(Normal)</strong></p>
<p><strong>Ductus venous show normal flow and spectrum.</strong></p>
<p><strong>Umbilical vein show normal flow.</strong></p>
<p></p>
<p><strong>IMPRESSION:-</strong></p>
<p><strong>Twin live intrauterine fetuses of about  weeks  day (+/- 1 week) (FETUS –A MATERNAL LEFT) and&nbsp;&nbsp;&nbsp;&nbsp;weeks&nbsp;&nbsp;&nbsp;&nbsp;day (+/- 1 week)  (FETUS –B  MATERNAL RIGHT )  gestational age.</strong></p>
<p><strong>COLOR DOPPLER OBSTETRICS STUDY IS NORMAL.</strong></p>
<p><strong>Advice follow up.</strong></p>
<p><strong>This is not anomaly scan</strong></p>
<p>(It must be noted that detailed fetal anatomy may not always be visible due to technical</p>
<p>difficulties related to fetal position, amniotic fluid volume, fetal movement and abdominal</p>
<p>wall thickness . Therefore all fetal anomalies may not necessarily be detected at every examination).</p>
<p> I, <strong>Dr.&nbsp;&nbsp;&nbsp;&nbsp;</strong>declare that while conducting USG on <strong>MRS.</strong>.I have neither detected nor disclosed the sex of her fetus to anybody in any manner.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-right-upper-limb-arterial-system",
    name: "BILATERAL UPPER LIMB ARTERIAL SYSTEM",
    category: "Radiology",
    department: "Color Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>UPPER LIMB ARTERIAL DOPPLER STUDY</strong></u></h3>
<p></p>
<p>B - Mode &amp; colour doppler study of arterial system of <strong>[Bilateral / Right / Left]</strong> upper limb performed with high frequency (7 to 11 MHz) linear probe.</p>
<p></p>
<p>Findings:-</p>
<p></p>
<p>Subclavian, axillary, brachial, radial and ulnar arteries show normal colour flow, spectrum and velocity.</p>
<p></p>
<p>No evidence of thrombus noted.</p>
<p></p>
<p><strong>Impression :- Normal upper limb arterial doppler study.</strong></p>
<p></p>
<p><strong>Adv- Clinical correlation and further evaluation.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-upper-limb-arterial-venous-system",
    name: "USG UPPER LIMB ARTERIAL VENOUS SYSTEM",
    category: "Radiology",
    department: "Color Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>UPPER LIMB (ARTERIAL + VENOUS) DOPPLER SYSTEM</strong></u></h3>
<p></p>
<p>B - Mode &amp; colour doppler study of arterial and venous system of <strong>[Bilateral / Right / Left]</strong> upper limb performed with high frequency (7 to 11 MHz) linear probe.</p>
<p></p>
<p><strong>Findings:-</strong></p>
<p></p>
<p>Subclavian, axillary, brachial, radial and ulnar arteries show normal colour flow, spectrum and velocity.</p>
<p></p>
<p>Vessels (venous) examined are subclavian vein, axillary, cephalic, basilic, radial, ulnar veins which are normal in course and caliber &amp; are normally compressible.</p>
<p></p>
<p><strong>No evidence of thrombus noted.</strong></p>
<p></p>
<p><strong>Impression :-</strong></p>
<p><strong>Normal upper limb arterial and venous doppler study.</strong></p>
<p></p>
<p><strong>Adv- Clinical correlation and further evaluation.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-obst-growth-scan",
    name: "OBSTETRIC SONOGRAPHY (USG OBST GROWTH SCAN)",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>OBSTETRIC SONOGRAPHY</strong></u></h3>
<p></p>
<p><strong>LMP –&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;  GA:- wks  days &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD BY LMP -</strong></p>
<p><strong><u>This examination shows a single live intra uterine fetus in changing/ cephalic/breech  presentation.</u></strong></p>
<p>The placenta is anterior / posterior in position, grade <strong>&nbsp;&nbsp;&nbsp;&nbsp;</strong>maturation and is well away from internal os.</p>
<p>Internal os is closed. Cervical length is normal.</p>
<p><strong>Amount of liquor is adequate for gestational age. (AFI - … cm)</strong></p>
<p><strong>Fetal cardiac activity is regular and normal. Spontaneous Fetal Movements are well appreciated.</strong></p>
<p><strong>FHR – … BPM.</strong></p>
<p><strong><u>The fetal growth parameters are as follows :</u></strong></p>
<table><tbody>
<tr>
<td><p>BPD</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>HC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>AC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>FL</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
</tbody></table>
<p><strong>MGA :  wks  day.</strong></p>
<p><strong>Estimated fetal weight is  gm</strong><strong><u>+</u></strong><strong>  gms .</strong></p>
<p><strong>EDD BY USG:-</strong></p>
<p></p>
<p><strong><u>IMPRESSION :-</u></strong></p>
<p><strong>Single live intrauterine fetus of estimated gestational age of&nbsp;&nbsp;&nbsp;&nbsp;wks  days  ± wks.</strong></p>
<p></p>
<p>Advice follow up.</p>
<p>This is not anomaly scan.</p>
<p></p>
<p>(It must be noted that detailed fetal anatomy may not always be visible due to technical</p>
<p>difficulties related to fetal position, amniotic fluid volume, fetal movement and abdominal</p>
<p>wall thickness. Therefore, all fetal anomalies may not necessarily be detected at every examination).</p>
<p></p>
<p><strong>PCPNDT Declaration:</strong> In compliance with the PCPNDT Act, fetal sex has neither been determined nor disclosed to anyone during or after this ultrasonography examination.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-breast-memography",
    name: "USG BREAST (MAMMOGRAPHY)",
    category: "Radiology",
    department: "Mammography",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOMAMMOGRAPHY / USG BREAST ([RIGHT / LEFT / BILATERAL])</strong></u></h3>
<p></p>
<p><strong>Side Examined:</strong> [Right / Left / Bilateral]</p>
<p>Breast parenchyma shows normal fibrofatty and glandular tissue echotexture.</p>
<p>No focal solid or cystic space-occupying lesion seen.</p>
<p>Retroareolar ducts appear normal in caliber (no ductal ectasia or intraductal mass).</p>
<p>Bilateral axillary regions are unremarkable with no significant lymphadenopathy.</p>
<p></p>
<p><strong>IMPRESSION – No remarkable sonographic abnormality detected (BIRADS-I).</strong></p>
<p><strong>ADV – Kindly correlate clinically.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-carotid-doppler",
    name: "CAROTID COLOR DOPPLER STUDY",
    category: "Radiology",
    department: "Vascular Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>CAROTID COLOR DOPPLER STUDY</strong></u></h3>
<p></p>
<table><tbody>
<tr>
<th><p></p></th>
<th><p>RIGHT</p></th>
<th><p>LEFT</p></th>
</tr>
<tr>
<td><p>CIMT</p></td>
<td><p>mm</p></td>
<td><p>mm</p></td>
</tr>
<tr>
<td><p>CCA-PSV</p></td>
<td><p>cm/sec</p></td>
<td><p>cm/sec</p></td>
</tr>
<tr>
<td><p>ICA-PSV</p></td>
<td><p>cm/sec</p></td>
<td><p>cm/sec</p></td>
</tr>
<tr>
<td><p>ECA-PSV</p></td>
<td><p>cm/sec</p></td>
<td><p>cm/sec</p></td>
</tr>
<tr>
<td><p>ICA-EDV</p></td>
<td><p>cm/sec</p></td>
<td><p>cm/sec</p></td>
</tr>
</tbody></table>
<p></p>
<p><strong>Right ICA/CCA PSV Ratio-</strong></p>
<p><strong>Left ICA/CCA PSV Ratio-</strong></p>
<p></p>
<p>Bilateral common carotid arteries, carotid bulb its branches into external carotid and internal carotid upto their visualized part reveals normal caliber and course.</p>
<p></p>
<p><strong> </strong>Rest of the vessels shows normal flow pattern and corresponding velocities.</p>
<p></p>
<p>Bilateral vertebral arteries appear normal in flow pattern.</p>
<p></p>
<p>No evidence of plaque or thrombus seen.</p>
<p></p>
<p><strong><u>IMPRESSION:-</u></strong><strong>&nbsp;&nbsp;&nbsp;&nbsp;Normal bilateral carotid doppler study.</strong></p>
<p></p>
<p><strong>It is a professional opinion, not valid for medico legal purpose</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-early-obs-crl",
    name: "USG EARLY OBS (CRL)",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>EARLY OBSTETRIC SONOGRAPHY</strong></u></h3>
<p></p>
<p><strong>LMP:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA BY LMP:  wks days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD by USG</strong></p>
<p>Uterus is gravid, shows single intra uterine gestational sac with a live fetus.</p>
<p>CRL measures –  cm corresponding to  wks  days of gestational age.</p>
<p>Fetal pole is seen.</p>
<p>Fetal cardiac activity is seen. FHR:-  BPM.</p>
<p><u>Internal os of cervix is closed &amp; cervical length appears normal.</u></p>
<p></p>
<p><strong><u>EDD BY USG:</u></strong></p>
<p></p>
<p><strong><u>IMPRESSTION:-</u></strong></p>
<p></p>
<p><strong>Single live intrauterine fetus of estimated gestational age of  wks  days ± 1 wks.</strong></p>
<p></p>
<p><strong>Advice:  Target scan between 19 to 22 wks.</strong></p>
<p><strong>This is not anomaly scan</strong></p>
<p></p>
<p><strong>PCPNDT Declaration:</strong> In compliance with the PCPNDT Act, fetal sex has neither been determined nor disclosed to anyone during or after this ultrasonography examination.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-early-obst-g-sac",
    name: "USG EARLY OBST (G SAC)",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>EARLY OBSTETRIC SONOGRAPHY</strong></u></h3>
<p></p>
<p><strong>LMP:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA BY LMP:  wks  days</strong></p>
<p>Uterus is gravid, shows single intra uterine gestational sac.</p>
<p><strong>G sac –  cm corresponding to  wks  days of gestational age.</strong></p>
<p>Fetal pole is not seen at present.</p>
<p><strong><u>Internal os of cervix is closed &amp; cervical length appears normal</u></strong></p>
<p></p>
<p><strong><u>IMPRESSTION:-</u></strong></p>
<p></p>
<p><strong>Single intrauterine G sac of estimated gestational age of  wks  days ± 1 wks.</strong></p>
<p></p>
<p><strong>Advice:</strong>  <strong>Follow up after 2 weeks.</strong></p>
<p></p>
<p><strong>This is not anomaly scan</strong></p>
<p></p>
<p>I, <strong>Dr. </strong>declare that while conducting USG on <strong>Mrs.</strong>, I have neither detected nor disclosed the sex of her fetus to anybody in any manner</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-early-obst-iugr-fetal-death",
    name: "USG EARLY OBST IUGR (FETAL DEATH)",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>EARLY OBSTETRIC SONOGRAPHY</strong></u></h3>
<p></p>
<p><strong>LMP:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA by LMP -  wks  days</strong></p>
<p>Uterus is gravid, shows single intra uterine gestational sac with a <strong>fetus</strong>.</p>
<p><strong>CRL measures –  cm corresponding to  wks  days of gestational age.</strong></p>
<p>Fetal pole is seen.</p>
<p><strong>Fetal cardiac activity is not seen in the present scan (examined at two serial intervals of 20-25 minutes).</strong></p>
<p><strong><u>Internal os of cervix is closed &amp; cervical length appears normal</u></strong></p>
<p></p>
<p><strong><u>IMPRESSION:-</u></strong></p>
<p></p>
<p><strong>Single intrauterine fetus of estimated gestational age of wks  days ± 1 wks with no evidence of cardiac activity in the present scan (examined at two serial intervals of 20-25 minutes) likely- intrauterine fetal death.</strong></p>
<p><strong>Advice:  Follow up</strong></p>
<p></p>
<p>I, <strong>Dr. </strong>declare that while conducting USG on <strong>Mrs.</strong>, I have neither detected nor disclosed the sex of her fetus to anybody in any manner</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-kub-male",
    name: "USG KUB MALE",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY - KUB</strong></u></h3>
<p></p>
<p>Both kidneys are normal in size, shape, outlines &amp; echogenicity.</p>
<p>Mid cortical thickness and corticomedullary differentiation is normal.</p>
<p>Pelvicalyceal system is undilated on both side.</p>
<p>Both ureters are undilated.</p>
<p></p>
<p>Right kidney.-&nbsp;&nbsp;&nbsp;&nbsp;cms.&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Left kidney.-&nbsp;&nbsp;&nbsp;&nbsp;cms</p>
<p></p>
<p>Urinary bladder is normal in shape &amp; contours .Its wall is normal</p>
<p></p>
<p>Prostate is normal in size, shape and echotexture</p>
<p>Pre void- cc</p>
<p>Post void- cc</p>
<p></p>
<p><strong>IMPRESSION :-</strong></p>
<p></p>
<p><strong>No significant abnormality seen.</strong></p>
<p></p>
<p> (ADV- clinical &amp; pathological correlation.)</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-local-region",
    name: "USG LOCAL REGION",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY – LOCAL REGION</strong></u></h3>
<p></p>
<p>No evidence of solid / cystic lesion noted.</p>
<p></p>
<p>No evidence of any collection/abscess noted.</p>
<p></p>
<p>No evidence of any inflammation &amp; soft tissue thickening.</p>
<p></p>
<p><u> Advice -&nbsp;&nbsp;&nbsp;&nbsp;Clinical correlation.</u></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-neck",
    name: "USG NECK",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>NECK SONOGRAPHY</strong></u></h3>
<p></p>
<p>Both lobes of thyroid and isthmus appears normal in size shape &amp; echogenicity.</p>
<p></p>
<p>Right lobe – cm.</p>
<p></p>
<p>Left lobe –  cm.</p>
<p></p>
<p>Bilateral parotid and submandibular glands appears normal size, shape &amp; echogenicity.</p>
<p></p>
<p>No focal lesion seen.</p>
<p></p>
<p><strong>IMPRESSION –</strong></p>
<p></p>
<p><strong>ADV – Clinical correlation and further evaluation suggested.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-nt-scan-for-twin",
    name: "USG NT SCAN FOR TWIN",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>OBSTETRIC SONOGRAPHY NT SCAN</strong></u></h3>
<p></p>
<p><strong>LMP –&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA BY LMP:&nbsp;&nbsp;&nbsp;&nbsp;wks  days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD BY LMP:</strong></p>
<p></p>
<p>This examination shows <strong>twin live dichorionic diamniotic intra uterine fetuses</strong> in changing presentation.</p>
<p>The placenta of both fetuses seen forming <strong>Anteriorly</strong> and away from internal OS. Internal OS is closed.</p>
<p></p>
<p>Amount of liquor is adequate for gestational age in both fetuses.</p>
<p></p>
<p>Fetal cardiac activity is regular and normal.</p>
<p>Spontaneous Fetal Movements are well appreciated.</p>
<p>FHR – Twin I-&nbsp;&nbsp;&nbsp;&nbsp;B/M</p>
<p style="text-align: center;">Twin II- B/M</p>
<p></p>
<p><strong>Parameters-</strong></p>
<p></p>
<p><strong>( Twin I ) ( Twin II )</strong></p>
<p><strong>FL - cm corresponding to  wks days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;FL - cm corresponding to  wks  days</strong></p>
<p><strong>CRL- cm corresponding to  wks  days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;CRL-  cm corresponding to  wks  days</strong></p>
<p></p>
<p>N.T. measures-&nbsp;&nbsp;&nbsp;&nbsp;mm (within normal range)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;N.T. measures-  mm (within normal range)</p>
<p></p>
<p>Nasal bone seen in both the fetuses.</p>
<p></p>
<p>Premaxillary triangle and mandibular gap sign seen.</p>
<p>Fetal skull &amp; lateral ventricle appear normal.</p>
<p>Fetal Heart &amp; Stomach seen. Cardiac situs normal.</p>
<p>Anterior abdomen wall appears intact.</p>
<p>All four limbs seen.</p>
<p>Three vessel cord seen.</p>
<p>Normal flow spectrum of ductus venosus seen.</p>
<p></p>
<p>Cervical length measures  cm</p>
<p></p>
<p><strong>EDD by USG:</strong></p>
<p></p>
<p><strong><u>IMPRESSTION :</u></strong></p>
<p></p>
<p><strong>Twin live dichorionic diamniotic intra uterine fetuses in changing presentation of gestational age of  Wks days  </strong><strong><u>+</u></strong><strong> 1  Wks.</strong></p>
<p></p>
<p>N.T. of both fetuses measures –&nbsp;&nbsp;&nbsp;&nbsp;mm (within normal range)</p>
<p></p>
<p>Suggested target scan between -19 to 22 week.</p>
<p></p>
<p>Advice follow up</p>
<p></p>
<p>This is not anomaly scan</p>
<p></p>
<p>(It must be noted that detailed fetal anatomy may not always be visible due to technical</p>
<p>difficulties related to fetal position, amniotic fluid volume, fetal movement and abdominal</p>
<p>wall thickness. Therefore, all fetal anomalies may not necessarily be detected at every examination).</p>
<p></p>
<p><strong>PCPNDT Declaration:</strong> In compliance with the PCPNDT Act, fetal sex has neither been determined nor disclosed to anyone during or after this ultrasonography examination.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-nt-scan",
    name: "USG NT SCAN (FIRST TRIMESTER SCREENING)",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>OBSTETRIC SONOGRAPHY NT SCAN</strong></u></h3>
<p></p>
<p><strong>LMP –GA BY LMP:  wks  day&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD BY LMP:</strong></p>
<p></p>
<p>This examination show single live intra uterine fetus in changing presentation.</p>
<p>The placenta – …..  and Grade I , away from internal OS. Internal OS is closed.</p>
<p>Cervical length measures …. cm.</p>
<p></p>
<p>Amount of liquor is adequate for gestational age.</p>
<p></p>
<p>Fetal cardiac activity is regular and normal. Spontaneous</p>
<p>Fetal Movements are well appreciated. FHR –  B/M</p>
<p></p>
<p><strong>CRL-&nbsp;&nbsp;&nbsp;&nbsp;cm corresponding to&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;days</strong></p>
<p></p>
<p><strong>BPD-&nbsp;&nbsp;&nbsp;&nbsp;cm corresponding to&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;days</strong></p>
<p><strong>HC-&nbsp;&nbsp;&nbsp;&nbsp;cm corresponding to&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;days</strong></p>
<p><strong>AC -&nbsp;&nbsp;&nbsp;&nbsp;cm corresponding to&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;days</strong></p>
<p><strong>FL-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;cm corresponding to&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;days</strong></p>
<p></p>
<p>Estimated fetal weight -&nbsp;&nbsp;&nbsp;&nbsp;gms.</p>
<p></p>
<p>N.T. measures –  mm (within normal range)</p>
<p></p>
<p>Nasal bone seen.</p>
<p></p>
<p>Premaxillary triangle and mandibular gap sign seen.</p>
<p>Fetal skull &amp; lateral ventricle appear normal.</p>
<p>Fetal Heart &amp; Stomach seen. Cardiac situs normal.</p>
<p>Anterior abdomen wall appears intact.</p>
<p>All four limbs seen.</p>
<p>Three vessel cord seen.</p>
<p>Normal flow spectrum of ductus venosus seen.</p>
<p><u>PI of bilateral uterine arteries are 1.92 &amp; 1.07 on right &amp; left side respectively and are normal for gestational age.</u></p>
<p></p>
<p><strong>EDD by USG:</strong></p>
<p></p>
<p><strong><u>IMPRESSTION:</u></strong></p>
<p></p>
<p><strong>Single live intra uterine fetus of estimated gestational age of&nbsp;&nbsp;&nbsp;&nbsp;Wks&nbsp;&nbsp;&nbsp;&nbsp;days  </strong><strong><u>+</u></strong><strong> 1  Wks.</strong></p>
<p></p>
<p><strong>N.T. measures –&nbsp;&nbsp;&nbsp;&nbsp;mm (within normal range)</strong></p>
<p></p>
<p><strong>Suggested target scan between -19 to 22 weeks.</strong></p>
<p></p>
<p><strong>Advice follow up</strong></p>
<p></p>
<p><strong>This is not anomaly scan</strong></p>
<p></p>
<p>(It must be noted that detailed fetal anatomy may not always be visible due to technical</p>
<p>difficulties related to fetal position, amniotic fluid volume, fetal movement and abdominal</p>
<p>wall thickness. Therefore, all fetal anomalies may not necessarily be detected at every examination).</p>
<p></p>
<p><strong>PCPNDT Declaration:</strong> In compliance with the PCPNDT Act, fetal sex has neither been determined nor disclosed to anyone during or after this ultrasonography examination.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-obst-doppler",
    name: "COLOR DOPPLER OBSTETRICS SONOGRAPHY",
    category: "Radiology",
    department: "Obstetric Ultrasound",
    htmlContent: `<h3 style="text-align: center;"><u><strong>COLOR DOPPLER OBSTETRICS SONOGRAPH</strong></u></h3>
<p><strong>LMP-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;GA BY LMP-  weeks  days&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;EDD BY LMP –</strong></p>
<p>Gravid uterus reveal <strong>single live</strong> fetus in <strong>cephalic</strong> presentation with following parameters:</p>
<table><tbody>
<tr>
<td><p>BPD</p></td>
<td><p>cm</p></td>
<td><p>Wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>HC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>AC</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
<tr>
<td><p>FL</p></td>
<td><p>cm</p></td>
<td><p>wks</p></td>
<td><p>days</p></td>
</tr>
</tbody></table>
<p><strong>MGA :&nbsp;&nbsp;&nbsp;&nbsp;wks&nbsp;&nbsp;&nbsp;&nbsp;day</strong></p>
<p>Fetal cardiac activity is seen &amp; is regular<strong> FHR –  Bpm.</strong> Fetal movements are seen.</p>
<p>Amniotic fluid is adequate (AFI  - cm) .</p>
<p>Placenta <strong>is posterior &amp; grade II </strong>is away from os. Internal os is closed.</p>
<p>Estimated fetal Wt. :<strong>  gm</strong> ( +/-10 %)</p>
<p><strong>EDD BY USG –</strong></p>
<p><strong>DOPPLER</strong></p>
<p>Uterine umbilical &amp; middle cerebral artery reveal normal wave form &amp; indices</p>
<p>for gestational age.</p>
<table><tbody>
<tr>
<th><p></p></th>
<th><p>PI</p></th>
<th><p>RI</p></th>
<th><p>Percentile</p></th>
</tr>
<tr>
<td><p>Umbilical</p></td>
<td><p>0.8</p></td>
<td><p>0.5</p></td>
<td><p>Normal</p></td>
</tr>
<tr>
<td><p>Middle cerebral artery</p></td>
<td><p>1.61</p></td>
<td><p>0.79</p></td>
<td><p>Normal</p></td>
</tr>
<tr>
<td><p>Uterine Rt :-</p></td>
<td><p>0.77</p></td>
<td><p>0.52</p></td>
<td><p>Normal</p></td>
</tr>
<tr>
<td><p>Lt :-</p></td>
<td><p>0.62</p></td>
<td><p>0.44</p></td>
<td><p>Normal</p></td>
</tr>
</tbody></table>
<p><strong>CPR:  2(Normal)</strong></p>
<p></p>
<p><strong>Ductus venous show normal flow and spectrum.</strong></p>
<p><strong>Umbilical vein shows normal flow.</strong></p>
<p><strong>IMPRESSION:-</strong></p>
<p><strong>Single live intrauterine fetus of about  weeks  days (+/- 2 week) of gestational age.</strong></p>
<p><strong>COLOR DOPPLER OBSTETRICS STUDY IS NORMAL.</strong></p>
<p><strong>Advice follow up.</strong></p>
<p><strong>This is not anomaly scan</strong></p>
<p>(It must be noted that detailed fetal anatomy may not always be visible due to technical</p>
<p>difficulties related to fetal position, amniotic fluid volume, fetal movement and abdominal</p>
<p>wall thickness. Therefore, all fetal anomalies may not necessarily be detected at every examination).</p>
<p></p>
<p><strong>PCPNDT Declaration:</strong> In compliance with the PCPNDT Act, fetal sex has neither been determined nor disclosed to anyone during or after this ultrasonography examination.</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-ovulation-study-folicular-study",
    name: "USG OVULATION STUDY (FOLLICULAR STUDY)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY OVULATION STUDY</strong></u></h3>
<p></p>
<p><strong>LMP:-</strong></p>
<p></p>
<p>Uterus<strong> </strong>is anteverted &amp; normal in size for age shape &amp; outlines.</p>
<p></p>
<p>Myometrial echotexture is smooth &amp; homogenous.</p>
<p></p>
<p>Endometrial echoes are normal. Cervix &amp; endocervical canal are normal.</p>
<p></p>
<p>Both ovaries are normal in size, shape &amp; echotexture.</p>
<p></p>
<table><tbody>
<tr>
<th><p>DATE</p></th>
<th><p>DAY OF MENSES</p></th>
<th><p>RT OVARY</p></th>
<th><p>LT OVARY</p></th>
<th><p>ENDOMETRIUM</p></th>
<th><p>POD</p></th>
</tr>
<tr>
<td><p></p></td>
<td><p>Day</p></td>
<td><p>mm</p></td>
<td><p>mm</p></td>
<td><p>mm</p></td>
<td><p></p></td>
</tr>
<tr>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
<tr>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
<td><p></p></td>
</tr>
</tbody></table>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-pelvic",
    name: "USG PELVIC",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY PELVIC REGION</strong></u></h3>
<p></p>
<p>Uterus is anteverted &amp; normal in size, shape &amp; outlines.</p>
<p></p>
<p>Uterus Size: cms.</p>
<p></p>
<p>Myometrial echotexture is smooth &amp; homogenous.</p>
<p></p>
<p>Endometrial is (mm) normal in thickness.</p>
<p>Cervix &amp; endocervical canal are normal.</p>
<p></p>
<p>Both ovaries are normal in size. Stroma is normal.</p>
<p>Right ovary vol.- cc</p>
<p>Left ovary vol.- cc</p>
<p>No evidence of free fluid seen in pouch of douglas.</p>
<p></p>
<p><strong>IMPRESSION –</strong></p>
<p></p>
<p><strong>NO REMARKABLE ABNORMALTITY SEEN.</strong></p>
<p></p>
<p><strong><em>Adv.-Clinical correlation suggested.</em></strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-perenium",
    name: "USG PERENIUM (PERIANAL)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY – LOCAL REGION ( Perianal)</strong></u></h3>
<p></p>
<p>No evidence of soft thickening / edema noted.</p>
<p></p>
<p>No evidence of solid / cystic lesion noted.</p>
<p></p>
<p>Underlying soft tissue appears normal.</p>
<p></p>
<p>No evidence of collection / abscess.</p>
<p></p>
<p><strong><u> Advice -  Clinical correlation and further evaluation if clinically indicated.</u></strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-perinial",
    name: "USG PERINIAL (PERIANAL)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY – LOCAL REGION ( Perianal)</strong></u></h3>
<p></p>
<p>No evidence of soft thickening / edema noted.</p>
<p></p>
<p>No evidence of solid / cystic lesion noted.</p>
<p></p>
<p>Underlying soft tissue appears normal.</p>
<p></p>
<p>No evidence of collection / abscess.</p>
<p></p>
<p><strong><u> Advice -  Clinical correlation and further evaluation if clinically indicated.</u></strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-renal-doppler",
    name: "USG RENAL DOPPLER",
    category: "Radiology",
    department: "Color Doppler",
    htmlContent: `<h3 style="text-align: center;"><u><strong>COLOR RENAL ARTERIAL DOPPLER</strong></u></h3>
<p></p>
<p>Right kidney (cm) is normal in size, shape, outlines &amp; echogenicity.</p>
<p>Mid cortical thickness and corticomedullary differentiation is normal.</p>
<p>Pelvicalyceal system and ureter is undilated on right side.</p>
<p></p>
<p>Left kidney (cm) is normal in size, shape, outlines &amp; echogenicity.</p>
<p>Mid cortical thickness and corticomedullary differentiation is normal.</p>
<p>Pelvicalyceal system and ureter is undilated on left side.</p>
<p></p>
<p>Doppler evaluation (RIGHT KIDNEY)-</p>
<p></p>
<p>Right renal artery, segmental, interlobar, intralobular &amp; arcuate arteries shows prominent flow with normal low resistance forward flow and normal spectral waveform.</p>
<p>Resistive index appears within normal limits (0.7)</p>
<p>RAR appears within normal limits.</p>
<p>Acceleration index &amp; acceleration time appears within normal limits.</p>
<p></p>
<p>Doppler evaluation (LEFT KIDNEY)-</p>
<p></p>
<p>Left renal artery, segmental, interlobar, intralobular &amp; arcuate arteries shows prominent flow with normal low resistance forward flow and normal spectral waveform.</p>
<p>Resistive index appears within normal limits (0.7)</p>
<p>RAR appears within normal limits.</p>
<p>Acceleration index &amp; acceleration time appears within normal limits.</p>
<p></p>
<p><strong> Impression :- Normal USG B mode &amp; colour doppler study.</strong></p>
<p></p>
<p><strong>ADV:- Clinic correlation &amp; further evaluation</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-scrotal-normal",
    name: "USG SCROTAL NORMAL",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SCROTAL SONOGRAPHY</strong></u></h3>
<p></p>
<p>Bilateral testis appears normal in size shape and echotexture.</p>
<p></p>
<p>Bilateral epididymis and spermatic cord appears normal in size shape and echotexture.</p>
<p></p>
<p>Right testis –  x x cm (vol –  cc)</p>
<p>Left testis – x x cm (vol –  cc)</p>
<p></p>
<p>No focal lesion seen.</p>
<p></p>
<p>No e/o hydrocele.</p>
<p></p>
<p>No evidence of varicocele.</p>
<p></p>
<p>Testicular artery, capsular artery and intra testicular arteries shows normal flow bilaterally.</p>
<p></p>
<p><strong>IMPRESSION – No remarkable abnormality seen.</strong></p>
<p></p>
<p><strong>(ADV- Follow up and clinico pathological correlation.)</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-shoulder",
    name: "USG SHOULDER (ROTATOR CUFF)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY – [RIGHT / LEFT] SHOULDER (ROTATOR CUFF)</strong></u></h3>
<p></p>
<p>Subscapularis, supraspinatus, and infraspinatus tendons appear normal in sonomorphology.</p>
<p>Long head of biceps tendon is located normally within the bicipital groove with intact fibrillar pattern.</p>
<p>Acromioclavicular joint appears normal.</p>
<p>No obvious full-thickness or partial-thickness tendon tear seen.</p>
<p>No obvious peritendinous collection, subacromial-subdeltoid bursal fluid, or increased vascularity noted.</p>
<p>Visualized muscles show normal sonomorphology with no focal collection or mass lesion.</p>
<p></p>
<p><strong>IMPRESSION – NO REMARKABLE SONOGRAPHIC ABNORMALITY SEEN.</strong></p>
<p><strong>Clinical correlation and further evaluation (MRI shoulder if clinically indicated) suggested.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-skull-head",
    name: "USG SKULL HEAD (TRANSFONTANELLE)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>USG Trans Fontanelle</strong></u></h3>
<p></p>
<p>Brain Parenchyma with bilateral hemispheres appears normal.</p>
<p>Ventricular system appears normal.</p>
<p>No evidence of mid line shift.</p>
<p>No evidence of any solid or cystic lesion noted.</p>
<p>Posterior fossa appears normal.</p>
<p>No evidence of herniation noted.</p>
<p></p>
<p><strong>Impression :- Normal USG trans fontanelle study.</strong></p>
<p></p>
<p>Advised :- Clinical correlation</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-whole-abdomen-female-1",
    name: "USG WHOLE ABDOMEN FEMALE",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY - WHOLE ABDOMEN</strong></u></h3>
<p></p>
<p>Liver is normal in size ( cm)<strong> </strong>and echotexture.</p>
<p>Intra and extra-hepatic biliary radicals are not dilated.</p>
<p>Hepatic vein &amp; Portal vein appear normal &amp; un-dilated.</p>
<p>CBD is normal in caliber &amp; un-dilated.</p>
<p></p>
<p>Gall bladder is well distended with echo-free lumen. Wall thickness is normal.</p>
<p>Spleen is normal in size<strong> </strong>( cms)<strong> </strong>and echotexture.</p>
<p>Pancreas is normal in size and echotexture.</p>
<p>Right kidney is normal in size (x cms), shape, outlines &amp; echotexture.</p>
<p>Mid cortical thickness and cortico-medullary differentiation is normal.</p>
<p>Pelvicalyceal system is un-dilated on right side.</p>
<p>Right ureter is undilated. No calculi seen at VUJ &amp; PUJ.</p>
<p></p>
<p>Left kidney is normal in size ( x cms), shape, outlines &amp; echotexture.</p>
<p>Mid cortical thickness and cortico-medullary differentiation is normal.</p>
<p>Pelvicalyceal system is un-dilated on left side.</p>
<p>Left ureter is undilated. No calculi seen at VUJ &amp; PUJ.</p>
<p></p>
<p>IVC and abdominal aorta are normal in calibre.</p>
<p>Urinary bladder is normal in shape &amp; contours. Its wall is normal.</p>
<p></p>
<p>Uterus is anteverted and normal in size ( x  x  cm) shape and echotexture. Myometrial echotexture is homogenous.</p>
<p>Cervix and endocervical canal appear normal.</p>
<p>Endometrium echoes are normal mm.</p>
<p></p>
<p>Both ovaries are normal in size, shape and echotexture.</p>
<p>Right ovary approx. vol.- cc</p>
<p>Left ovary approx. vol.- cc</p>
<p>There is no definite evidence of lymphadenopathy.</p>
<p></p>
<p><strong>IMPRESSION – No significant abnormality seen.</strong></p>
<p></p>
<p><strong>Adv.-Clinical correlation suggested.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-whole-abdomen-female-nivedita-maam-copy",
    name: "USG WHOLE ABDOMEN FEMALE (DR. NIVEDITA)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY - WHOLE ABDOMEN</strong></u></h3>
<p></p>
<p>Liver is normal in size (cm)<strong> </strong>and echotexture.</p>
<p>Intra and extra-hepatic biliary radicals are not dilated.</p>
<p>Hepatic vein &amp; Portal vein appear normal &amp; un-dilated.</p>
<p>CBD is normal in caliber &amp; un-dilated.</p>
<p></p>
<p>Gall bladder is well distended with echo-free lumen. Wall thickness is normal.</p>
<p>Spleen is normal in size<strong> </strong>(cms)<strong> </strong>and echotexture.</p>
<p>Pancreas is normal in size and echotexture.</p>
<p>Both kidneys are normal in size shape, outlines &amp; echotexture.</p>
<p>Cortico-medullary differentiation is normal.</p>
<p>Pelvicalyceal system is un-dilated on both sides.</p>
<p>Both ureters are undilated.</p>
<p>Right kidney – cm&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Left kidney – cm</p>
<p></p>
<p>Urinary bladder is normal in shape &amp; contours. Its wall is normal.</p>
<p>No evidence of intra-abdominal lymphadenopathy.</p>
<p>No e/o ascites.</p>
<p></p>
<p>Uterus is anteverted and normal in size cm shape and echotexture. Myometrial echotexture is homogenous.</p>
<p>Cervix and endocervical canal appear normal.</p>
<p>Endometrium echoes are normal  mm.</p>
<p></p>
<p>Both ovaries are normal in size, shape and echotexture.</p>
<p>Right ovary approx. vol.- cc</p>
<p>Left ovary approx. vol.- cc</p>
<p></p>
<p><strong>IMPRESSION – No significant abnormality seen.</strong></p>
<p></p>
<p><strong>Adv.-Clinical correlation suggested.</strong></p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-wholw-abdomen-male-nivedita-maam-copy",
    name: "USG WHOLE ABDOMEN MALE (DR. NIVEDITA)",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY - WHOLE ABDOMEN</strong></u></h3>
<p></p>
<p>Liver is normal in size ( cm)<strong> </strong>and echotexture.</p>
<p>Intra and extra-hepatic biliary radicals are not dilated.</p>
<p>Hepatic vein &amp; Portal vein appear normal &amp; un-dilated.</p>
<p>CBD is normal in caliber &amp; un-dilated.</p>
<p></p>
<p>Gall bladder is well distended with echo-free lumen. Wall thickness is normal.</p>
<p>Spleen is normal in size<strong> </strong>(cms)<strong> </strong>and echotexture.</p>
<p>Pancreas is normal in size and echotexture.</p>
<p>Both kidneys are normal in size shape, outlines &amp; echotexture.</p>
<p>Cortico-medullary differentiation is normal.</p>
<p>Pelvicalyceal system is un-dilated on both sides.</p>
<p>Both ureters are undilated.</p>
<p></p>
<p>Right kidney – cm&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Left kidney – cm</p>
<p></p>
<p>Urinary bladder is normal in shape &amp; contours. Its wall is normal.</p>
<p>No evidence of intra-abdominal lymphadenopathy.</p>
<p>No e/o ascites.</p>
<p></p>
<p>Prostate is normal in size, shape and echotexture.</p>
<p></p>
<p><strong>IMPRESSION :-</strong></p>
<p><strong>No significant abnormality seen.</strong></p>
<p></p>
<p> (ADV- clinical &amp; pathological correlation.)</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: "tpl-usg-wholw-abdomen-male",
    name: "USG WHOLE ABDOMEN MALE",
    category: "Radiology",
    department: "Sonography / USG",
    htmlContent: `<h3 style="text-align: center;"><u><strong>SONOGRAPHY - WHOLE ABDOMEN</strong></u></h3>
<p></p>
<p><strong>Liver is normal in size (cm) and shows normal echotexture.</strong></p>
<p>Intra and extra-hepatic biliary radicals are not dilated.</p>
<p>Hepatic vein &amp; Portal vein appear normal &amp; undilated.</p>
<p>CBD is normal in caliber &amp; undilated.</p>
<p></p>
<p>Gall bladder is well distended with echo-free lumen. Wall thickness is normal.</p>
<p>Spleen is normal in size (cm) and echotexture.</p>
<p>Visualized part of Pancreas is normal in size and echotexture.</p>
<p></p>
<p>Right kidney is normal in size (cms), shape, outlines &amp; echotexture.</p>
<p>Mid cortical thickness and cortico-medullary differentiation is normal.</p>
<p>Pelvicalyceal system is un-dilated on right side.</p>
<p>Right ureter is undilated. No calculi seen at VUJ &amp; PUJ.</p>
<p></p>
<p>Left kidney is normal in size (cms), shape, outlines &amp; echotexture.</p>
<p>Mid cortical thickness and cortico-medullary differentiation is normal.</p>
<p>Pelvicalyceal system is un-dilated on left side.</p>
<p>Left ureter is undilated. No calculi seen at VUJ &amp; PUJ.</p>
<p></p>
<p>IVC and abdominal aorta are normal in caliber.</p>
<p>No evidence of intra-abdominal lymphadenopathy &amp; ascites.</p>
<p></p>
<p>Urinary bladder is normal in shape &amp; contours. Its wall is normal.</p>
<p>Prostate is normal in size, shape and echotexture.</p>
<p></p>
<p><strong>IMPRESSION :-</strong></p>
<p><strong>No significant abnormality seen.</strong></p>
<p></p>
<p> (ADV- clinical &amp; pathological correlation.)</p>`,
    defaultImpression: '',
    defaultRecommendations: ''
  },
  {
    id: 'tpl-urine-routine',
    name: 'Urine Routine & Microscopic Examination (Urinalysis)',
    category: 'Pathology',
    department: 'Clinical Pathology',
    htmlContent: `
      <h3>CLINICAL PATHOLOGY - URINE ROUTINE & MICROSCOPY</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left; margin-bottom: 12px;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th colspan="4" style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #1e293b;">PHYSICAL & CHEMICAL EXAMINATION</th>
          </tr>
          <tr style="background-color: #f8fafc; font-size: 11px;">
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Parameter</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Biological Reference</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Method</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Quantity</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">25</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">mL</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Visual</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Colour</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Pale Yellow</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Pale Yellow / Straw</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Visual</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Transparency / Appearance</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Clear</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Clear</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Visual</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Specific Gravity</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">1.020</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">1.010 - 1.030</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Refractometer</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Reaction (pH)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">6.5 (Slightly Acidic)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">4.6 - 8.0</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Strip Indicator</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Urine Protein (Albumin)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #16a34a;">NIL</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">NIL (Negative)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Colorimetric Strip</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Urine Sugar (Glucose)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #16a34a;">NIL</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">NIL (Negative)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Enzymatic / Strip</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Ketone Bodies (Acetone)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Negative</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Negative</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Legal's Strip</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Bile Salts & Bile Pigments</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Negative</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Negative</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Hay's / Fouchet's</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Urobilinogen</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Normal (0.2 mg/dL)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Normal (&lt; 1.0 mg/dL)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Ehrlich's Reaction</td>
          </tr>
        </tbody>
      </table>

      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th colspan="4" style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #1e293b;">MICROSCOPIC EXAMINATION (Centrifuged Sediment)</th>
          </tr>
          <tr style="background-color: #f8fafc; font-size: 11px;">
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Element</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Observed</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Reference Interval</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Unit</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Pus Cells (Leucocytes)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">1 - 2</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">0 - 5</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">/ HPF</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Red Blood Cells (RBCs)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">NIL</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">0 - 2</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">/ HPF</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Epithelial Cells</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">2 - 4</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Occasional (0 - 5)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">/ HPF</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Casts</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Not Seen</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Absent</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">/ LPF</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Crystals</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Not Seen</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Absent</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">/ HPF</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Bacteria / Yeast</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">Absent</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Absent</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">/ HPF</td>
          </tr>
        </tbody>
      </table>
    `,
    defaultImpression: 'Routine and microscopic examination of urine is within physiological biological reference intervals. No active urinary sediment or signs of acute UTI.',
    defaultRecommendations: 'Please correlate with clinical presentation.'
  },
  {
    id: 'tpl-kft-biochem',
    name: 'Kidney Function Test (KFT / Renal Profile)',
    category: 'Pathology',
    department: 'Biochemistry',
    htmlContent: `
      <h3>BIOCHEMISTRY REPORT - KIDNEY FUNCTION TEST (KFT / RFT)</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Test Parameter</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Biological Reference Interval</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Blood Urea</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">24.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">15.0 - 45.0</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Serum Creatinine</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">0.95</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0.70 - 1.30 (Male) / 0.50 - 1.10 (Female)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Blood Urea Nitrogen (BUN)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">11.2</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">7.0 - 20.0</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">BUN / Creatinine Ratio</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">11.8</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Ratio</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">10.0 - 20.0</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Serum Uric Acid</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">5.1</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">3.5 - 7.2 (Male) / 2.6 - 6.0 (Female)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Serum Calcium (Total)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">9.4</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">8.8 - 10.6</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Serum Sodium (Na+)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">141.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mEq/L</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">136.0 - 145.0</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Serum Potassium (K+)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">4.3</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mEq/L</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">3.5 - 5.1</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Serum Chloride (Cl-)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">102.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mEq/L</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">98.0 - 107.0</td>
          </tr>
        </tbody>
      </table>
    `,
    defaultImpression: 'Renal parameters and serum electrolytes are within normal physiological reference intervals.',
    defaultRecommendations: 'Clinical correlation recommended.'
  },
  {
    id: 'tpl-thyroid-profile',
    name: 'Thyroid Function Test (Total T3, Total T4, TSH)',
    category: 'Pathology',
    department: 'Biochemistry / Endocrinology',
    htmlContent: `
      <h3>ENDOCRINOLOGY - THYROID PROFILE (CLIA METHOD)</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Investigation Parameter</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Reference Biological Interval</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Total Triiodothyronine (T3)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">1.20</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">ng/mL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0.80 - 2.00</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Total Thyroxine (T4)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">8.40</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">µg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">5.10 - 14.10</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Thyroid Stimulating Hormone (TSH)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">2.45</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">µIU/mL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">0.35 - 4.94 (Adults)</td>
          </tr>
        </tbody>
      </table>
      <p style="font-size: 11px; color: #64748b; margin-top: 8px;">Method: Chemiluminescence Immunoassay (CLIA). TSH levels are subject to circadian rhythm.</p>
    `,
    defaultImpression: 'Euthyroid status. Serum T3, T4, and TSH are within reference biological limits.',
    defaultRecommendations: 'Correlate with clinical findings and history.'
  },
  {
    id: 'tpl-blood-sugar-panel',
    name: 'Blood Glucose & Diabetic Screen (FBS, PPBS, HbA1c)',
    category: 'Pathology',
    department: 'Biochemistry',
    htmlContent: `
      <h3>BIOCHEMISTRY - BLOOD GLUCOSE & DIABETIC PROFILE</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Investigation Parameter</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Reference Interval / ADA Criteria</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Fasting Blood Sugar (FBS)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">92.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">70.0 - 99.0 (Normal)<br/>100.0 - 125.0 (Pre-Diabetes)<br/>&gt; 126.0 (Diabetes)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Post Prandial Blood Sugar (PPBS)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">124.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 140.0 (Normal)<br/>140.0 - 199.0 (Impaired Tolerance)<br/>&gt; 200.0 (Diabetes)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>HbA1c (Glycated Hemoglobin)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">5.4</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">%</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 5.7% (Non-Diabetic)<br/>5.7 - 6.4% (Pre-Diabetes)<br/>&gt; 6.5% (Diabetes)</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Estimated Average Glucose (eAG)</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">108</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">mg/dL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">Calculated from HbA1c</td>
          </tr>
        </tbody>
      </table>
    `,
    defaultImpression: 'Normoglycemic glycemic status. HbA1c within normal physiological range indicating optimal glycemic control over past 3 months.',
    defaultRecommendations: 'Maintain healthy lifestyle and balanced dietary regimen.'
  },
  {
    id: 'tpl-vitamin-profile',
    name: 'Vitamin Profile (25-OH Vitamin D3 & Vitamin B12)',
    category: 'Pathology',
    department: 'Biochemistry / Immunoassay',
    htmlContent: `
      <h3>IMMUNOASSAY - 25-OH VITAMIN D & VITAMIN B12</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Investigation</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Biological Reference Interval</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>25-OH Vitamin D (Total)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">32.5</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">ng/mL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">&lt; 20.0 : Deficient<br/>20.0 - 30.0 : Insufficient<br/>30.0 - 100.0 : Sufficient<br/>&gt; 100.0 : Toxicity Risk</td>
          </tr>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Vitamin B12 (Cyanocobalamin)</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">385.0</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">pg/mL</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">211.0 - 911.0 (Normal)<br/>&lt; 200.0 : Deficient</td>
          </tr>
        </tbody>
      </table>
      <p style="font-size: 11px; color: #64748b; margin-top: 8px;">Method: Fully Automated Chemiluminescent Microparticle Immunoassay (CMIA).</p>
    `,
    defaultImpression: 'Serum 25-OH Vitamin D and Vitamin B12 are within sufficient physiological reference intervals.',
    defaultRecommendations: 'Routine dietary intake and annual clinical surveillance advised.'
  },
  {
    id: 'tpl-serology-widal',
    name: 'Serology Screen (Widal / Typhoid / Dengue / CRP)',
    category: 'Pathology',
    department: 'Microbiology & Serology',
    htmlContent: `
      <h3>SEROLOGY - FEBRILE AGGLUTINATION & INFECTION SCREEN</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left; margin-bottom: 12px;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th colspan="3" style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">WIDAL SLIDE / TUBE AGGLUTINATION TEST</th>
          </tr>
          <tr style="background-color: #f8fafc; font-size: 11px;">
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Antigen</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Observed Titer</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Significance Cutoff</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Salmonella Typhi 'O'</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">&lt; 1:20 (Negative)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Titer &gt; 1:80 considered clinically significant</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Salmonella Typhi 'H'</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">&lt; 1:20 (Negative)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Titer &gt; 1:160 considered clinically significant</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Salmonella Paratyphi 'AH'</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">&lt; 1:20 (Negative)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Titer &gt; 1:80 considered clinically significant</td>
          </tr>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Salmonella Paratyphi 'BH'</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold;">&lt; 1:20 (Negative)</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">Titer &gt; 1:80 considered clinically significant</td>
          </tr>
        </tbody>
      </table>

      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Parameter</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Observed</th>
            <th style="padding: 6px 8px; border: 1px solid #cbd5e1;">Reference Interval</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;"><strong>C-Reactive Protein (CRP, Quantitative)</strong></td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: bold; color: #0284c7;">2.1 mg/L</td>
            <td style="padding: 5px 8px; border: 1px solid #cbd5e1;">&lt; 6.0 mg/L (Normal)</td>
          </tr>
        </tbody>
      </table>
    `,
    defaultImpression: 'Widal test negative. No significant agglutination observed. C-Reactive Protein (CRP) within normal physiological baseline.',
    defaultRecommendations: 'Clinical correlation recommended. Repeat testing if fever persists beyond 7 days.'
  },
  {
    id: 'tpl-pathology-general',
    name: 'General Pathology / Biochemistry Report Table',
    category: 'Pathology',
    department: 'Pathology & Laboratory Medicine',
    htmlContent: `
      <h3>DIAGNOSTIC PATHOLOGY LABORATORY INVESTIGATION</h3>
      <table style="width: 100%; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Investigation / Parameter</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Observed Value</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Unit</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1;">Biological Reference Interval</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;"><strong>Primary Diagnostic Marker</strong></td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-weight: bold;">_____</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">-</td>
            <td style="padding: 6px 8px; border: 1px solid #cbd5e1;">_____</td>
          </tr>
        </tbody>
      </table>
      <p style="font-size: 11px; color: #64748b; margin-top: 10px;">Sample Type: Per Specimen Label. Internal Quality Control verified.</p>
    `,
    defaultImpression: '',
    defaultRecommendations: 'Please correlate with clinical presentation and history.'
  },
  {
    id: 'tpl-ct-brain',
    name: 'CT Scan Brain (NCCT / CECT)',
    category: 'Radiology',
    department: 'Computed Tomography (CT)',
    htmlContent: `
      <h3>COMPUTED TOMOGRAPHY (CT) SCAN - BRAIN</h3>
      <p><strong>Technique:</strong> Axial helical CT sections of the brain acquired from skull base to vertex.</p>
      <hr/>
      <ul>
        <li><strong>Cerebral Parenchyma:</strong> Normal attenuation of gray and white matter. No acute intracranial hemorrhage, infarct, or focal mass lesion seen.</li>
        <li><strong>Ventricles &amp; Cisterns:</strong> Ventricular system and basal cisterns are normal in size and symmetry. No midline shift or hydrocephalus.</li>
        <li><strong>Posterior Fossa:</strong> Brainstem and cerebellar hemispheres appear unremarkable.</li>
        <li><strong>Calvarium &amp; Sinuses:</strong> Visualized bony calvarium, orbits, mastoids, and paranasal sinuses appear intact and clear.</li>
      </ul>
    `,
    defaultImpression: 'No significant acute intracranial abnormality detected on CT Brain.',
    defaultRecommendations: 'Clinical correlation and MRI Brain if clinically warranted for acute ischemia.'
  },
  {
    id: 'tpl-hrct-chest',
    name: 'CT / HRCT Thorax (Chest)',
    category: 'Radiology',
    department: 'Computed Tomography (CT)',
    htmlContent: `
      <h3>HIGH RESOLUTION COMPUTED TOMOGRAPHY (HRCT / CT) - THORAX</h3>
      <p><strong>Technique:</strong> Contiguous thin-section helical CT images of the thorax evaluated in lung and mediastinal windows.</p>
      <hr/>
      <ul>
        <li><strong>Lung Parenchyma:</strong> Both lung fields demonstrate normal aeration. No consolidation, ground-glass opacity, cavitation, or interstitial thickening seen.</li>
        <li><strong>Airways &amp; Pleura:</strong> Trachea and major bronchi are patent. No pleural effusion or pneumothorax.</li>
        <li><strong>Mediastinum &amp; Heart:</strong> Mediastinal structures and cardiac silhouette are unremarkable. No significant mediastinal/hilar lymphadenopathy.</li>
        <li><strong>Bony Thorax:</strong> Visualized thoracic spine, ribs, and chest wall appear intact.</li>
      </ul>
    `,
    defaultImpression: 'Normal CT / HRCT Thorax study.',
    defaultRecommendations: 'Correlate clinically.'
  },
  {
    id: 'tpl-ct-abdomen',
    name: 'CT Abdomen / KUB / MRCP',
    category: 'Radiology',
    department: 'Computed Tomography (CT)',
    htmlContent: `
      <h3>CROSS-SECTIONAL IMAGING - ABDOMEN &amp; PELVIS / KUB</h3>
      <p><strong>Technique:</strong> Helical axial sections with coronal and sagittal reconstructions.</p>
      <hr/>
      <ul>
        <li><strong>Hepatobiliary System:</strong> Liver, gall bladder, CBD, and IHBR appear normal in attenuation and caliber. No calculus or mass lesion.</li>
        <li><strong>Pancreas, Spleen &amp; Adrenals:</strong> Normal morphology and enhancement without peripancreatic stranding.</li>
        <li><strong>Kidneys, Ureters &amp; Bladder (KUB):</strong> Bilateral kidneys show normal size, contour, and excretion. No obstructive calculus or hydronephrosis.</li>
        <li><strong>Bowel &amp; Peritoneum:</strong> Bowel loops, appendix, and retroperitoneum appear unremarkable. No free fluid or lymphadenopathy.</li>
      </ul>
    `,
    defaultImpression: 'No significant abdominopelvic abnormality detected.',
    defaultRecommendations: 'Clinical and biochemical correlation suggested.'
  },
  {
    id: 'tpl-ct-general',
    name: 'CT Scan (Spine / PNS / MSK / Region)',
    category: 'Radiology',
    department: 'Computed Tomography (CT)',
    htmlContent: `
      <h3>COMPUTED TOMOGRAPHY (CT) SCAN - REGION EXAMINED: [SPECIFY REGION]</h3>
      <p><strong>Technique:</strong> Thin-section helical CT acquisition with multiplanar (MPR) 3D bone and soft-tissue reconstructions.</p>
      <hr/>
      <ul>
        <li><strong>Bony Architecture:</strong> Visualized bones and articular surfaces show normal cortical alignment and trabecular density.</li>
        <li><strong>Soft Tissues &amp; Spaces:</strong> Surrounding soft tissue planes and neurovascular spaces are preserved without hematoma or collection.</li>
      </ul>
    `,
    defaultImpression: 'Normal CT examination of the examined region.',
    defaultRecommendations: 'Correlate with clinical findings.'
  },
  {
    id: 'tpl-mri-spine',
    name: 'MRI Spine (Cervical / Dorsal / Lumbosacral)',
    category: 'Radiology',
    department: 'Magnetic Resonance Imaging (1.5T / 3.0T)',
    htmlContent: `
      <h3>MAGNETIC RESONANCE IMAGING (MRI) - [CERVICAL / LUMBOSACRAL] SPINE</h3>
      <p><strong>Sequences:</strong> Sagittal T1, T2, STIR and Axial T1, T2 sequences.</p>
      <hr/>
      <ul>
        <li><strong>Vertebral Alignment &amp; Marrow:</strong> Normal lordotic curvature. Vertebral body heights and marrow signal intensities are preserved.</li>
        <li><strong>Intervertebral Discs:</strong> Intervertebral disc spaces and hydration appear normal with no significant disc herniation or neural foraminal compromise.</li>
        <li><strong>Spinal Cord &amp; Canal:</strong> Spinal cord / conus medullaris and cauda equina nerve roots show normal signal without canal stenosis.</li>
        <li><strong>Paraspinal Soft Tissues:</strong> Paraspinal muscles and prevertebral soft tissues are unremarkable.</li>
      </ul>
    `,
    defaultImpression: 'Normal MRI study of the spine without significant disc bulge or cord compression.',
    defaultRecommendations: 'Correlate with neurological examination.'
  },
  {
    id: 'tpl-mri-msk',
    name: 'MRI Musculoskeletal / Joint / Body Region',
    category: 'Radiology',
    department: 'Magnetic Resonance Imaging (1.5T / 3.0T)',
    htmlContent: `
      <h3>MAGNETIC RESONANCE IMAGING (MRI) - [KNEE / SHOULDER / JOINT / REGION]</h3>
      <p><strong>Sequences:</strong> Multiplanar T1, T2, PD Fat-Sat / STIR sequences.</p>
      <hr/>
      <ul>
        <li><strong>Bones &amp; Articular Cartilage:</strong> Normal marrow signal intensity and intact articular cartilage surfaces without occult fracture.</li>
        <li><strong>Ligaments / Tendons / Menisci:</strong> Major ligaments, menisci/labrum, and tendinous insertions demonstrate normal continuity and low signal intensity.</li>
        <li><strong>Joint Space:</strong> No significant joint effusion or periarticular collection.</li>
      </ul>
    `,
    defaultImpression: 'No significant internal derangement or osseous abnormality seen.',
    defaultRecommendations: 'Orthopedic clinical correlation suggested.'
  },
  {
    id: 'tpl-xray-msk',
    name: 'Digital X-Ray (Spine / Bone / Joint / KUB)',
    category: 'Radiology',
    department: 'Digital Radiography',
    htmlContent: `
      <h3>DIGITAL RADIOGRAPHY (X-RAY) - [REGION &amp; VIEW]</h3>
      <hr/>
      <ul>
        <li><strong>Bony Structures &amp; Alignment:</strong> Visualized bones show normal cortical outline, mineralization, and joint alignment.</li>
        <li><strong>Fracture / Lesion Screen:</strong> No obvious fracture line, dislocation, or focal lytic/sclerotic lesion seen.</li>
        <li><strong>Joint Spaces &amp; Soft Tissues:</strong> Articular joint spaces are preserved. Surrounding soft tissues appear unremarkable.</li>
      </ul>
    `,
    defaultImpression: 'No obvious acute fracture or bony abnormality seen on current radiograph.',
    defaultRecommendations: 'Clinical correlation; further cross-sectional imaging if pain persists.'
  },
  {
    id: 'tpl-xray-hsg',
    name: 'Hysterosalpingography (HSG) Study',
    category: 'Radiology',
    department: 'Digital Radiography',
    htmlContent: `
      <h3>HYSTEROSALPINGOGRAPHY (HSG)</h3>
      <p><strong>Technique:</strong> Under strict asepsis, water-soluble iodinated contrast instilled via cervical cannula under fluoroscopic guidance.</p>
      <hr/>
      <ul>
        <li><strong>Uterine Cavity:</strong> Normal in size, triangular contour, and smooth outline with no filling defect.</li>
        <li><strong>Fallopian Tubes:</strong> Bilateral fallopian tubes are normal in course and caliber with free peritoneal spillage of contrast noted bilaterally.</li>
      </ul>
    `,
    defaultImpression: 'Normal uterine cavity with bilateral patent fallopian tubes.',
    defaultRecommendations: 'Gynecological clinical correlation.'
  },
  {
    id: 'tpl-ecg-12lead',
    name: '12-Lead Electrocardiogram (ECG)',
    category: 'Cardiology',
    department: 'Cardiology',
    htmlContent: `
      <h3>12-LEAD RESTING ELECTROCARDIOGRAM (ECG)</h3>
      <hr/>
      <ul>
        <li><strong>Rate &amp; Rhythm:</strong> _____ bpm; Normal Sinus Rhythm.</li>
        <li><strong>Axis &amp; Intervals:</strong> Normal axis; PR Interval: _____ ms; QRS Duration: _____ ms; QTc: _____ ms.</li>
        <li><strong>ST-T Changes:</strong> No acute ST-segment elevation/depression or T-wave inversion noted.</li>
      </ul>
    `,
    defaultImpression: 'Normal resting 12-lead ECG study.',
    defaultRecommendations: 'Correlate with cardiac symptoms and troponin/Echo if clinically indicated.'
  },
  {
    id: 'tpl-neuro-eeg-ncv',
    name: 'Neurodiagnostics (EEG / NCV / EMG)',
    category: 'Radiology',
    department: 'Neurodiagnostics',
    htmlContent: `
      <h3>CLINICAL NEUROPHYSIOLOGY REPORT ([EEG / NCV / EMG])</h3>
      <hr/>
      <ul>
        <li><strong>Recording Protocol:</strong> Standard multi-channel surface electrode / nerve conduction study performed.</li>
        <li><strong>Background / Latencies:</strong> Background activity / distal latencies, amplitudes, and conduction velocities are within normative limits for age.</li>
        <li><strong>Activation / Abnormal Waveforms:</strong> No significant epileptiform discharges, focal slowing, or conduction block recorded.</li>
      </ul>
    `,
    defaultImpression: 'Normal neurophysiological study within reference limits.',
    defaultRecommendations: 'Neurology correlation advised.'
  },
  {
    id: 'tpl-usg-pelvic-male',
    name: 'Ultrasound (USG) Pelvis - Male',
    category: 'Radiology',
    department: 'Sonography / USG',
    htmlContent: `
      <h3>ULTRASONOGRAPHY OF PELVIC REGION (MALE)</h3>
      <hr/>
      <ul>
        <li><strong>Urinary Bladder:</strong> Adequately distended with smooth wall contour. No intravesical calculus, diverticulum, or mass lesion seen. Pre-void volume: _____ ml, Post-void residual: _____ ml.</li>
        <li><strong>Prostate Gland:</strong> Normal in size (_____ x _____ x _____ cm, volume approx. _____ cc), shape, and homogeneous echotexture. Capsule intact.</li>
        <li><strong>Seminal Vesicles &amp; Pelvis:</strong> Bilateral seminal vesicles appear normal. No free fluid or pelvic lymphadenopathy.</li>
      </ul>
    `,
    defaultImpression: 'Normal pelvic ultrasound study (Male).',
    defaultRecommendations: 'Correlate clinically.'
  },
  {
    id: 'tpl-coag-panel',
    name: 'Coagulation Profile (PT / INR / APTT)',
    category: 'Pathology',
    department: 'Hematology & Hemostasis',
    htmlContent: `
      <h3>HEMOSTASIS &amp; COAGULATION REPORT (3.2% SODIUM CITRATE PLASMA)</h3>
      <table><thead><tr><th>Investigation Parameter</th><th>Observed Value</th><th>Unit</th><th>Reference Interval</th></tr></thead><tbody>
        <tr><td><strong>Prothrombin Time (PT)</strong></td><td>_____</td><td>seconds</td><td>11.0 - 14.5</td></tr>
        <tr><td><strong>PT Control</strong></td><td>_____</td><td>seconds</td><td>12.0 - 13.5</td></tr>
        <tr><td><strong>INR (International Normalized Ratio)</strong></td><td>_____</td><td>ratio</td><td>0.80 - 1.20 (Therapeutic: 2.0 - 3.0)</td></tr>
        <tr><td><strong>APTT / PTTK</strong></td><td>_____</td><td>seconds</td><td>26.0 - 38.0</td></tr>
      </tbody></table>
    `,
    defaultImpression: '',
    defaultRecommendations: 'Correlate with anticoagulant therapy status.'
  },
  {
    id: 'tpl-semen-analysis',
    name: 'Semen Analysis (WHO Criteria)',
    category: 'Pathology',
    department: 'Clinical Pathology',
    htmlContent: `
      <h3>CLINICAL PATHOLOGY - SEMEN ANALYSIS</h3>
      <table><thead><tr><th>Parameter</th><th>Observed</th><th>WHO Reference</th></tr></thead><tbody>
        <tr><td><strong>Abstinence / Liquefaction Time</strong></td><td>_____ / _____ min</td><td>2-7 days / &lt; 60 min</td></tr>
        <tr><td><strong>Volume &amp; pH</strong></td><td>_____ mL / pH _____</td><td>&ge; 1.4 mL / pH &ge; 7.2</td></tr>
        <tr><td><strong>Total Sperm Concentration</strong></td><td>_____ million/mL</td><td>&ge; 16 million/mL</td></tr>
        <tr><td><strong>Progressive Motility / Morphology</strong></td><td>_____ % / _____ %</td><td>&ge; 30% PR / &ge; 4% Normal</td></tr>
        <tr><td><strong>Pus Cells / RBCs</strong></td><td>_____ / HPF</td><td>&lt; 1 million/mL</td></tr>
      </tbody></table>
    `,
    defaultImpression: '',
    defaultRecommendations: 'Follow up with andrology/urology consultation.'
  },
  {
    id: 'tpl-culture-sensitivity',
    name: 'Microbiology Culture & Antibiotic Sensitivity',
    category: 'Pathology',
    department: 'Microbiology',
    htmlContent: `
      <h3>MICROBIOLOGY - CULTURE &amp; ANTIBIOTIC SUSCEPTIBILITY</h3>
      <p><strong>Specimen:</strong> [Urine / Blood / Pus / Sputum / Swab]</p>
      <ul>
        <li><strong>Gram Stain / Direct Microscopy:</strong> _____</li>
        <li><strong>Culture Result (After 48h Incubation):</strong> _____ (No significant pathogenic growth / Organism isolated: _____)</li>
        <li><strong>Colony Count:</strong> _____ CFU/mL</li>
      </ul>
      <table><thead><tr><th>Antibiotic</th><th>Sensitivity (S / I / R)</th><th>Antibiotic</th><th>Sensitivity (S / I / R)</th></tr></thead><tbody>
        <tr><td>Amoxicillin-Clavulanate</td><td>_____</td><td>Ceftriaxone</td><td>_____</td></tr>
        <tr><td>Ciprofloxacin</td><td>_____</td><td>Amikacin</td><td>_____</td></tr>
        <tr><td>Nitrofurantoin</td><td>_____</td><td>Meropenem</td><td>_____</td></tr>
      </tbody></table>
    `,
    defaultImpression: '',
    defaultRecommendations: 'Correlate clinically with antibiotic stewardship guidelines.'
  },
  {
    id: 'tpl-viral-serology',
    name: 'Serology & Viral Markers (HIV / HBsAg / HCV)',
    category: 'Pathology',
    department: 'Serology & Immunology',
    htmlContent: `
      <h3>IMMUNOLOGY &amp; SEROLOGY PANEL</h3>
      <table><thead><tr><th>Investigation</th><th>Method</th><th>Result</th><th>Cutoff / Reference</th></tr></thead><tbody>
        <tr><td><strong>HIV I &amp; II Antibodies + p24 Ag</strong></td><td>CLIA / Rapid Immunoassay</td><td>_____</td><td>Non-Reactive (&lt; 1.0 S/Co)</td></tr>
        <tr><td><strong>HBsAg (Hepatitis B Surface Antigen)</strong></td><td>CLIA / ELISA</td><td>_____</td><td>Non-Reactive (&lt; 1.0 S/Co)</td></tr>
        <tr><td><strong>Anti-HCV Antibodies</strong></td><td>CLIA / ELISA</td><td>_____</td><td>Non-Reactive (&lt; 1.0 S/Co)</td></tr>
      </tbody></table>
    `,
    defaultImpression: '',
    defaultRecommendations: 'Screening assay; confirm reactive samples per NACO guidelines.'
  },
  {
    id: 'tpl-histopathology-cytology',
    name: 'Histopathology / Cytopathology (Biopsy / FNAC / Pap)',
    category: 'Pathology',
    department: 'Histopathology & Cytology',
    htmlContent: `
      <h3>HISTOPATHOLOGY / CYTOPATHOLOGY REPORT</h3>
      <p><strong>Specimen / Site:</strong> _____ &nbsp; | &nbsp; <strong>Clinical History:</strong> _____</p>
      <hr/>
      <ul>
        <li><strong>Gross / Aspirate Description:</strong> _____</li>
        <li><strong>Microscopic Findings:</strong> _____</li>
      </ul>
    `,
    defaultImpression: '',
    defaultRecommendations: 'Clinico-pathological correlation recommended.'
  }
];

export interface TemplateLookupOptions {
  testName: string;
  category?: string;
  department?: string;
  gender?: string;
  patientName?: string;
  defaultTemplateId?: string;
}

const GENERIC_CATALOG_TEMPLATES = new Set([
  'tpl-usg-abdomen',
  'tpl-xray-chest',
  'tpl-cbc-pathology',
]);

/**
 * Safely normalizes patient gender using explicit gender string OR patient salutation prefix (Mr/Mrs/Master/Baby/Ms).
 */
export function detectGender(gender?: string, patientName?: string): 'male' | 'female' | 'unknown' {
  const g = (gender || '').trim().toLowerCase();
  if (g === 'female' || g === 'f' || g.startsWith('fem')) return 'female';
  if (g === 'male' || g === 'm' || (g.startsWith('m') && !g.startsWith('miss') && !g.startsWith('mrs') && !g.startsWith('ms'))) return 'male';

  const nameLower = (patientName || '').trim().toLowerCase();
  if (/^(mrs|ms|miss|smt|kumari|baby\s*girl)\b\.?/i.test(nameLower)) {
    return 'female';
  }
  if (/^(mr|shri|master|baby\s*boy)\b\.?/i.test(nameLower)) {
    return 'male';
  }

  return 'unknown';
}

/**
 * Intelligently matches a diagnostic test to its specialized clinical report template.
 * Guarantees Pathology tests never open Sonography, generic catalog placeholders don't override
 * gender-specific Whole Abdomen / KUB templates, and every specialized radiology template resolves.
 */
export function findTemplateForTest(options: TemplateLookupOptions): ClinicalTemplate {
  // 1. Only honor explicit non-generic template IDs immediately
  if (options.defaultTemplateId && !GENERIC_CATALOG_TEMPLATES.has(options.defaultTemplateId)) {
    const directMatch = CLINICAL_TEMPLATES.find(t => t.id === options.defaultTemplateId);
    if (directMatch) return directMatch;
  }

  const name = (options.testName || '').trim().toLowerCase();
  const cat = (options.category || '').trim().toLowerCase();
  const dept = (options.department || '').trim().toLowerCase();
  const resolvedGender = detectGender(options.gender, options.patientName);

  // 2. Pathology & Clinical Biochemistry Specific Mappings
  if (/(\bpt\b|\bpt\/inr|\binr\b|prothrombin|aptt|pttk|coagulation|d-dimer|fibrinogen)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-coag-panel');
    if (tpl) return tpl;
  }

  if (/(\bsemen\b|sperm)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-semen-analysis');
    if (tpl) return tpl;
  }

  if (/(culture\s*(?:&|and)?\s*sensit|c\/s\b|\bafb\b\s*culture)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-culture-sensitivity');
    if (tpl) return tpl;
  }

  if (/(\bhiv\b|hbsag|hepatitis\s*b|\bhcv\b|\bvdrl\b|rpr|viral\s*marker)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-viral-serology');
    if (tpl) return tpl;
  }

  if (/(biopsy|\bfnac\b|fine\s*needle|\bpap\b\s*smear|histopath|cytology)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-histopathology-cytology');
    if (tpl) return tpl;
  }

  if (/(\bcbc\b|hemogram|haemogram|blood\s*count|complete\s*blood|\bwbc\b|\btlc\b|\bdlc\b|\besr\b|platelet)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-cbc-pathology');
    if (tpl) return tpl;
  }

  if (/(\blipid\b|cholesterol|triglyceride|\bhdl\b|\bldl\b|\bvldl\b)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-lipid-profile');
    if (tpl) return tpl;
  }

  if (/(\blft\b|liver\s*function|bilirubin|\bsgot\b|\bsgpt\b|\bast\b|\balt\b|alkaline\s*phosphatase|\bggt\b)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-lft-biochem');
    if (tpl) return tpl;
  }

  if (/(\bkft\b|\brft\b|kidney\s*function|renal\s*function|creatinine|\burea\b|uric\s*acid|\bbun\b|electrolytes)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-kft-biochem');
    if (tpl) return tpl;
  }

  if (/(\burine\b|urinalysis|urine\s*r\/m|urine\s*routine|urine\s*re|urine\s*me)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-urine-routine');
    if (tpl) return tpl;
  }

  if (/(\bthyroid\b|\btsh\b|\bt3\b|\bt4\b|\btft\b|\bft3\b|\bft4\b)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-thyroid-profile');
    if (tpl) return tpl;
  }

  if (/(\bglucose\b|\bsugar\b|\bfbs\b|\bppbs\b|\brbs\b|\bhba1c\b|glycated|diabetes)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-blood-sugar-panel');
    if (tpl) return tpl;
  }

  if (/(\bvitamin\b|vit-d|25-oh|\bb12\b|cobalamin|cholecalciferol)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-vitamin-profile');
    if (tpl) return tpl;
  }

  if (/(\bwidal\b|typhoid|dengue|\bns1\b|malaria|\bmp\b|\bcrp\b|serology)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-serology-widal');
    if (tpl) return tpl;
  }

  // 3. Cardiology Mappings (Separate 12-Lead ECG from Echocardiography!)
  if (/(\becg\b|electrocardiogram|rhythm\s*strip)/i.test(name) && !/echo/i.test(name)) {
    const ecgTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-ecg-12lead');
    if (ecgTpl) return ecgTpl;
  }

  if (/(\becho\b|echocardiography|2d\s*echo|color\s*doppler\s*eco|\beco\b)/i.test(name)) {
    if (name.includes('arpit')) {
      const arpit = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-echo-normal-formate-dr-arpit-sir');
      if (arpit) return arpit;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-echo-normal-report');
    if (tpl) return tpl;
  }

  // 3b. Neurodiagnostics (EEG / NCV / EMG)
  if (/(\beeg\b|\bncv\b|\bemg\b|nerve\s*conduction|electromyography|bera)/i.test(name) || dept.includes('neuro')) {
    const neuroTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-neuro-eeg-ncv');
    if (neuroTpl) return neuroTpl;
  }

  // 4. Obstetric Ultrasound & Specialized Antenatal Scans
  if (/(\bnt\s*scan\b|nt\/nb|nuchal)/i.test(name)) {
    if (/\btwin/i.test(name)) {
      const twinNt = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-nt-scan-for-twin');
      if (twinNt) return twinNt;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-nt-scan');
    if (tpl) return tpl;
  }

  if (/(\btwin.*obs|obs.*twin|twin.*growth|twin.*doppler|twins|twing)/i.test(name)) {
    if (/(\bdoppler\b)/i.test(name)) {
      const twinDoppler = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-twins-obst-doppler');
      if (twinDoppler) return twinDoppler;
    }
    const twinTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-twing-obst-growth-scan');
    if (twinTpl) return twinTpl;
  }

  if (/(\banomaly\b|target\s*scan|level\s*2|level\s*ii|malformation|fetal\s*echo)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-ap-obs-anomaly-scan');
    if (tpl) return tpl;
  }

  if (/(\bearly\s*obs|early\s*obstetric|\bcrl\b|\bg\s*sac\b|gestational\s*sac|iugr|fetal\s*death)/i.test(name)) {
    if (/(iugr|fetal\s*death|demise)/i.test(name)) {
      const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-early-obst-iugr-fetal-death');
      if (tpl) return tpl;
    }
    if (/(\bg\s*sac\b|gestational\s*sac)/i.test(name) && !/\bcrl\b/i.test(name)) {
      const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-early-obst-g-sac');
      if (tpl) return tpl;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-early-obs-crl');
    if (tpl) return tpl;
  }

  if (/(\bobs.*doppler\b|obstetric\s*doppler|umbilical\s*doppler)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-obst-doppler');
    if (tpl) return tpl;
  }

  if (/(\bgrowth\s*scan\b|obstetric\s*growth|fetal\s*growth|fetal\s*biometry|obstetric|obstetrics|\bobs\b|antenatal|anc\b|pregnancy|gravid|fetal)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-obst-growth-scan');
    if (tpl) return tpl;
  }

  // 5. Vascular Color Doppler Scans
  if (/(\bcarotid\b)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-carotid-doppler');
    if (tpl) return tpl;
  }

  if (/(\brenal\s*doppler\b|renal\s*arterial)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-renal-doppler');
    if (tpl) return tpl;
  }

  if (/(\blower\s*limb.*arterial.*venous|\blower\s*limb.*both|arterial\s*and\s*venous.*lower)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-lower-limb-artrial-and-venous-both');
    if (tpl) return tpl;
  }

  if (/(\blower\s*limb|dvt|venous\s*doppler)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-color-doppler-lower-limb-venous-system');
    if (tpl) return tpl;
  }

  if (/(\bupper\s*limb)/i.test(name)) {
    if (/venous/i.test(name)) {
      const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-upper-limb-arterial-venous-system');
      if (tpl) return tpl;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-right-upper-limb-arterial-system');
    if (tpl) return tpl;
  }

  // 6. Specialized Organ & Small-Parts Scans
  if (/(gynecomastia|gynaecomastia)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-pseudo-gynecomastia');
    if (tpl) return tpl;
  }

  if (/(\btranscranial\b|neurosonogram|\bnsg\b|fontanelle)/i.test(name)) {
    if (/skull|head|fontanelle/i.test(name)) {
      const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-skull-head');
      if (tpl) return tpl;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-transcranial');
    if (tpl) return tpl;
  }

  if (/(\bskull\b|\bhead\b.*usg|usg.*head)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-skull-head');
    if (tpl) return tpl;
  }

  if (/(\bbreast\b|mammograph|sonomammo)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-breast-memography');
    if (tpl) return tpl;
  }

  if (/(\bneck\b|thyroid\s*usg|parotid|submandibular)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-neck');
    if (tpl) return tpl;
  }

  if (/(\bscrot|testis|testicular)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-scrotal-normal');
    if (tpl) return tpl;
  }

  if (/(\bshoulder\b|rotator\s*cuff)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-shoulder');
    if (tpl) return tpl;
  }

  if (/(perinial|perineal|perenium|perianal)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-perinial');
    if (tpl) return tpl;
  }

  if (/(local\s*region|superficial\s*swelling|soft\s*tissue)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-local-region');
    if (tpl) return tpl;
  }

  if (/(\bovulation\b|\bfollic|folliculometry)/i.test(name)) {
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-ovulation-study-folicular-study');
    if (tpl) return tpl;
  }

  if (/(\bpelvic\b|\bpelvis\b|\btvs\b|uterus|adnexa|ovary|ovarian)/i.test(name) && !/abdomen/i.test(name) && !/kub/i.test(name) && !/\bmri\b|\bct\b|x-?ray/i.test(name)) {
    if (resolvedGender === 'male' && !/(\btvs\b|uterus|adnexa|ovary|ovarian)/i.test(name)) {
      const malePelvis = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-pelvic-male');
      if (malePelvis) return malePelvis;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-pelvic');
    if (tpl) return tpl;
  }

  // KUB (Gender Aware: Female includes Pelvis/Uterus; Male includes Prostate; Unknown uses neutral general abdomen)
  if (/(\bkub\b|kidney\s*ureter\s*bladder)/i.test(name) && !/\bmri\b|\bct\b|x-?ray/i.test(name)) {
    if (resolvedGender === 'female') {
      const femaleKub = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-kub-female');
      if (femaleKub) return femaleKub;
    }
    if (resolvedGender === 'male') {
      const maleKub = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-kub-male');
      if (maleKub) return maleKub;
    }
    const neutralKub = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-abdomen');
    if (neutralKub) return neutralKub;
  }

  // 7. Computed Tomography (CT Scan / HRCT / CECT / NCCT) & MRCP
  if (/(\bct\b|hrct|cect|ncct|ct\s*scan|\bmrcp\b|computed\s*tomography)/i.test(name) || dept.includes('computed')) {
    if (/(brain|head|pns|sinus|temporal)/i.test(name)) {
      const ctBrain = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-ct-brain');
      if (ctBrain) return ctBrain;
    }
    if (/(chest|thorax|hrct|lung|pulmonary)/i.test(name)) {
      const hrct = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-hrct-chest');
      if (hrct) return hrct;
    }
    if (/(abdomen|pelvis|kub|urogram|triphasic|mrcp|liver|pancreas)/i.test(name)) {
      const ctAbd = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-ct-abdomen');
      if (ctAbd) return ctAbd;
    }
    const ctGen = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-ct-general');
    if (ctGen) return ctGen;
  }

  // 7b. Magnetic Resonance Imaging (MRI Brain vs Spine vs MSK/Joint)
  if (/(\bmri\b|magnetic\s*resonance)/i.test(name) || dept.includes('mri')) {
    if (/(spine|cervical|dorsal|thoracic|lumbar|l-?s\s*spine|c-?spine)/i.test(name)) {
      const mriSpine = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-mri-spine');
      if (mriSpine) return mriSpine;
    }
    if (/(knee|shoulder|ankle|wrist|hip|elbow|pelvis|joint|acl|menisc|msk)/i.test(name)) {
      const mriMsk = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-mri-msk');
      if (mriMsk) return mriMsk;
    }
    if (/(abdomen|pelvis|mrcp|fistulogram|liver)/i.test(name)) {
      const ctAbd = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-ct-abdomen');
      if (ctAbd) return ctAbd;
    }
    const tpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-mri-brain');
    if (tpl) return tpl;
  }

  // 7c. Radiography (X-Ray Chest vs HSG vs MSK / Spine / KUB)
  if (/(\bhsg\b|hysterosalpingograph)/i.test(name) || dept.includes('hsg')) {
    const hsgTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-xray-hsg');
    if (hsgTpl) return hsgTpl;
  }

  if (/(\bx-ray\b|\bxray\b|radiograph)/i.test(name) || dept.includes('radiography')) {
    if (/(chest|\bpa\b|\bap\b.*chest|thorax)/i.test(name)) {
      const chestTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-xray-chest');
      if (chestTpl) return chestTpl;
    }
    const mskXray = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-xray-msk');
    if (mskXray) return mskXray;
  }

  // 8. Sonography Whole Abdomen (Gender Aware: Female includes Uterus/Adnexa; Male includes Prostate)
  if (/(\babdomen\b|\babdo\b|sonography|usg|ultrasound)/i.test(name)) {
    if (resolvedGender === 'female') {
      const femaleTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-whole-abdomen-female-1');
      if (femaleTpl) return femaleTpl;
    } else if (resolvedGender === 'male') {
      const maleTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-wholw-abdomen-male');
      if (maleTpl) return maleTpl;
    }
    const generalTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-abdomen');
    if (generalTpl) return generalTpl;
  }

  // 9. Department/Modality Fallback (Never cross-contaminate Pathology with Sonography!)
  if (cat.includes('path') || dept.includes('path') || dept.includes('hema') || dept.includes('bio') || dept.includes('micro') || cat.includes('lab')) {
    const pathTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-pathology-general') || CLINICAL_TEMPLATES.find(t => t.id === 'tpl-cbc-pathology');
    if (pathTpl) return pathTpl;
  }

  if (cat.includes('cardio') || dept.includes('cardio') || dept.includes('echo')) {
    const echoTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-echo-normal-report');
    if (echoTpl) return echoTpl;
  }

  if (options.defaultTemplateId) {
    const fallbackMatch = CLINICAL_TEMPLATES.find(t => t.id === options.defaultTemplateId);
    if (fallbackMatch) return fallbackMatch;
  }

  if (cat.includes('radio') || dept.includes('radio') || dept.includes('usg') || dept.includes('sono') || dept.includes('x-ray')) {
    const usgTpl = CLINICAL_TEMPLATES.find(t => t.id === 'tpl-usg-abdomen');
    if (usgTpl) return usgTpl;
  }

  return CLINICAL_TEMPLATES[0];
}
