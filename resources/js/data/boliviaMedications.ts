export interface BoliviaMedication {
  name: string;
  unit: string;
  therapeutic_use: string;
}

/**
 * Laboratorios farmacéuticos frecuentes en Santa Cruz y Bolivia (incluye Genérico).
 */
export const BOLIVIA_LABORATORIES: string[] = [
  'Genérico',
  'Laboratorios IFA (Santa Cruz)',
  'Laboratorios Terbol (Santa Cruz)',
  'Laboratorios Bagó de Bolivia',
  'Droguería INTI',
  'Laboratorios Cofar',
  'Laboratorios Alcos',
  'Laboratorios Vita',
  'Laboratorios Lafar',
  'Laboratorios Crespal',
  'Laboratorios SAE',
  'Laboratorios Sigma Corp (Santa Cruz)',
  'Laboratorios Delta',
  'Laboratorios Valencia',
  'Laboratorios Hahnemann',
  'Laboratorios Prosalud',
  'Laboratorios Tecnofarma',
  'Laboratorios Roemmers',
  'Laboratorios Mega Labs',
  'Laboratorios Saval',
  'Laboratorios Chile',
  'Laboratorios Bayer',
  'Laboratorios Pfizer',
  'Laboratorios Sanofi',
];

/**
 * Catálogo de medicamentos esenciales y de uso frecuente en clínicas y farmacias de Bolivia
 * (basado en LINAME Bolivia).
 */
export const BOLIVIA_MEDICATIONS: BoliviaMedication[] = [
  // Analgésicos, antipiréticos y antiinflamatorios (AINEs)
  { name: 'Paracetamol 500mg', unit: 'tab', therapeutic_use: 'Analgésico y antipirético para alivio del dolor leve a moderado y fiebre.' },
  { name: 'Paracetamol 1g', unit: 'tab', therapeutic_use: 'Analgésico y antipirético de alta dosis para dolor moderado y estados febriles.' },
  { name: 'Paracetamol 120mg/5ml Jarabe', unit: 'frasco', therapeutic_use: 'Analgésico y antipirético pediátrico para fiebre y malestar general.' },
  { name: 'Ibuprofeno 400mg', unit: 'tab', therapeutic_use: 'Antiinflamatorio no esteroideo (AINE) para dolor, inflamación y fiebre.' },
  { name: 'Ibuprofeno 600mg', unit: 'tab', therapeutic_use: 'Antiinflamatorio y analgésico para dolores musculares, articulares y postoperatorios.' },
  { name: 'Ibuprofeno 100mg/5ml Suspensión', unit: 'frasco', therapeutic_use: 'Antiinflamatorio y antipirético pediátrico.' },
  { name: 'Diclofenaco Sódico 50mg', unit: 'tab', therapeutic_use: 'Antiinflamatorio y analgésico para dolor articular, muscular y cólicos.' },
  { name: 'Diclofenaco 75mg/3ml Ampolla', unit: 'amp', therapeutic_use: 'Antiinflamatorio inyectable para dolor agudo, cólico renal y postoperatorio.' },
  { name: 'Ketorolaco 10mg', unit: 'tab', therapeutic_use: 'Analgésico potente de corto plazo para dolor moderado a severo.' },
  { name: 'Ketorolaco 30mg/1ml Ampolla', unit: 'amp', therapeutic_use: 'Analgésico inyectable para dolor agudo postoperatorio o traumático.' },
  { name: 'Ketorolaco 60mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Analgésico inyectable de acción rápida para dolor intenso.' },
  { name: 'Naproxeno 500mg', unit: 'tab', therapeutic_use: 'Antiinflamatorio para artritis, tendinitis, dolor menstrual y migraña.' },
  { name: 'Meloxicam 15mg', unit: 'tab', therapeutic_use: 'Antiinflamatorio selectivo para osteoartritis, lumbalgia y artritis reumatoide.' },
  { name: 'Metamizol (Dipirona) 500mg', unit: 'tab', therapeutic_use: 'Analgésico y antipirético para fiebre alta y dolor agudo.' },
  { name: 'Metamizol (Dipirona) 1g/2ml Ampolla', unit: 'amp', therapeutic_use: 'Analgésico y antipirético inyectable para fiebre refractaria y dolor severo.' },
  { name: 'Tramadol 50mg', unit: 'cap', therapeutic_use: 'Analgésico opioide para dolor moderado a intenso.' },
  { name: 'Tramadol 100mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Analgésico opioide inyectable para dolor postquirúrgico o agudo severo.' },
  { name: 'Ácido Acetilsalicílico (Aspirina) 100mg', unit: 'tab', therapeutic_use: 'Antiagregante plaquetario para prevención cardiovascular.' },
  { name: 'Ácido Mefenámico 500mg', unit: 'tab', therapeutic_use: 'Analgésico antiinflamatorio indicado para dismenorrea y dolor leve a moderado.' },
  { name: 'Celecoxib 200mg', unit: 'cap', therapeutic_use: 'Antiinflamatorio inhibidor COX-2 con menor irritación gástrica.' },

  // Antibióticos
  { name: 'Amoxicilina 500mg', unit: 'cap', therapeutic_use: 'Antibiótico betalactámico para infecciones respiratorias, urinarias y odontológicas.' },
  { name: 'Amoxicilina 250mg/5ml Suspensión', unit: 'frasco', therapeutic_use: 'Antibiótico pediátrico para otitis, faringitis e infecciones bacterianas.' },
  { name: 'Amoxicilina + Ácido Clavulánico 875/125mg', unit: 'tab', therapeutic_use: 'Antibiótico de amplio espectro resistente a betalactamasas.' },
  { name: 'Azitromicina 500mg', unit: 'tab', therapeutic_use: 'Antibiótico macrólido para infecciones respiratorias, piel y ETS.' },
  { name: 'Ciprofloxacino 500mg', unit: 'tab', therapeutic_use: 'Antibiótico fluoroquinolona para infecciones urinarias, gastrointestinales y óseas.' },
  { name: 'Levofloxacino 500mg', unit: 'tab', therapeutic_use: 'Antibiótico de amplio espectro para neumonía, sinusitis e infecciones urinarias.' },
  { name: 'Cefalexina 500mg', unit: 'cap', therapeutic_use: 'Cefalosporina de 1ra generación para infecciones de piel, tejidos blandos y vías urinarias.' },
  { name: 'Cefixima 400mg', unit: 'tab', therapeutic_use: 'Cefalosporina de 3ra generación oral para infecciones respiratorias y urinarias.' },
  { name: 'Ceftriaxona 1g Ampolla', unit: 'amp', therapeutic_use: 'Antibiótico cefalosporina inyectable de amplio espectro para infecciones graves.' },
  { name: 'Cefotaxima 1g Ampolla', unit: 'amp', therapeutic_use: 'Antibiótico inyectable de amplio espectro de uso hospitalario.' },
  { name: 'Gentamicina 80mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Antibiótico aminoglucósido inyectable para infecciones por bacilos Gram negativos.' },
  { name: 'Clindamicina 300mg', unit: 'cap', therapeutic_use: 'Antibiótico para infecciones por anaerobios, piel, tejidos blandos y abscesos.' },
  { name: 'Metronidazol 500mg', unit: 'tab', therapeutic_use: 'Antiparasitario y antibiótico para infecciones anaerobias, giardiasis y vaginosis.' },
  { name: 'Metronidazol 500mg Óvulos', unit: 'caja', therapeutic_use: 'Tratamiento local de infecciones vaginales bacterianas y por tricomonas.' },
  { name: 'Cotrimoxazol (Sulfametoxazol + Trimetoprim) 800/160mg', unit: 'tab', therapeutic_use: 'Antibiótico para infecciones urinarias, respiratorias y diarrea infecciosa.' },
  { name: 'Doxiciclina 100mg', unit: 'cap', therapeutic_use: 'Antibiótico tetraciclina para infecciones respiratorias, acné y ETS.' },
  { name: 'Penicilina Benzatínica 1.200.000 UI', unit: 'amp', therapeutic_use: 'Antibiótico inyectable de depósito para faringoamigdalitis estreptocócica y sífilis.' },
  { name: 'Penicilina Benzatínica 2.400.000 UI', unit: 'amp', therapeutic_use: 'Antibiótico inyectable de depósito de alta dosis.' },
  { name: 'Nitrofurantoína 100mg', unit: 'cap', therapeutic_use: 'Antiséptico urinario para infecciones agudas del tracto urinario bajo.' },
  { name: 'Claritromicina 500mg', unit: 'tab', therapeutic_use: 'Antibiótico macrólido para infecciones respiratorias y erradicación de H. pylori.' },

  // Gastrointestinales
  { name: 'Omeprazol 20mg', unit: 'cap', therapeutic_use: 'Inhibidor de bomba de protones para gastritis, reflujo y úlcera péptica.' },
  { name: 'Omeprazol 40mg Ampolla', unit: 'amp', therapeutic_use: 'Protector gástrico intravenoso para hemorragia digestiva y profilaxis hospitalaria.' },
  { name: 'Esomeprazol 40mg', unit: 'tab', therapeutic_use: 'Inhibidor de ácido gástrico para enfermedad por reflujo gastroesofágico (ERGE).' },
  { name: 'Ranitidina 50mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Antiácido H2 inyectable para control de acidez gástrica.' },
  { name: 'Metoclopramida 10mg', unit: 'tab', therapeutic_use: 'Antiemético y procinético para náuseas, vómitos y reflujo.' },
  { name: 'Metoclopramida 10mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Antiemético inyectable para control rápido de náuseas y vómitos.' },
  { name: 'Ondansetrón 8mg/4ml Ampolla', unit: 'amp', therapeutic_use: 'Antiemético potente para prevención y control de vómitos postoperatorios.' },
  { name: 'Butilbromuro de Hioscina (Buscapina) 10mg', unit: 'tab', therapeutic_use: 'Antiespasmódico para cólicos abdominales, biliares y menstruales.' },
  { name: 'Butilbromuro de Hioscina 20mg/1ml Ampolla', unit: 'amp', therapeutic_use: 'Antiespasmódico inyectable para espasmos gastrointestinales y renales agudos.' },
  { name: 'Loperamida 2mg', unit: 'cap', therapeutic_use: 'Antidiarreico sintomático para diarrea aguda no infecciosa.' },
  { name: 'Sales de Rehidratación Oral (SRO)', unit: 'sobre', therapeutic_use: 'Reposición de agua y electrolitos en cuadros de diarrea y deshidratación.' },
  { name: 'Lactulosa Jarabe', unit: 'frasco', therapeutic_use: 'Laxante osmótico para estreñimiento crónico y encefalopatía hepática.' },
  { name: 'Simeticona 80mg', unit: 'tab', therapeutic_use: 'Antiflatulento para alivio de gases, distensión abdominal y meteorismo.' },
  { name: 'Albendazol 400mg', unit: 'tab', therapeutic_use: 'Antiparasitario de amplio espectro para helmintiasis intestinales.' },
  { name: 'Nitazoxanida 500mg', unit: 'tab', therapeutic_use: 'Antiparasitario de amplio espectro para protozoos y helmintos.' },

  // Corticoides y Antialérgicos
  { name: 'Dexametasona 4mg/1ml Ampolla', unit: 'amp', therapeutic_use: 'Corticoide inyectable antiinflamatorio, antialérgico y antiedematoso.' },
  { name: 'Dexametasona 8mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Corticoide inyectable de alta potencia para inflamación severa y reacciones alérgicas.' },
  { name: 'Betametasona 4mg/1ml Ampolla', unit: 'amp', therapeutic_use: 'Corticoide de acción prolongada para procesos inflamatorios y alérgicos.' },
  { name: 'Hidrocortisona 100mg Ampolla', unit: 'amp', therapeutic_use: 'Corticoide intravenoso para crisis asmática, shock anafiláctico e inflamación aguda.' },
  { name: 'Prednisona 20mg', unit: 'tab', therapeutic_use: 'Corticoide oral para enfermedades inflamatorias, autoinmunes y alergias.' },
  { name: 'Loratadina 10mg', unit: 'tab', therapeutic_use: 'Antihistamínico no sedante para rinitis alérgica y urticaria.' },
  { name: 'Cetirizina 10mg', unit: 'tab', therapeutic_use: 'Antialérgico de segunda generación para rinitis, conjuntivitis alérgica y prurito.' },
  { name: 'Clorfeniramina 4mg', unit: 'tab', therapeutic_use: 'Antihistamínico clásico para reacciones alérgicas y síntomas de resfrío.' },
  { name: 'Clorfeniramina 10mg/1ml Ampolla', unit: 'amp', therapeutic_use: 'Antihistamínico inyectable para reacciones alérgicas agudas y urticaria.' },

  // Respiratorios
  { name: 'Salbutamol 100mcg Inhalador (Aerosol)', unit: 'frasco', therapeutic_use: 'Broncodilatador de rescate para crisis de asma y broncoespasmo.' },
  { name: 'Salbutamol Solución para Nebulizar 5mg/ml', unit: 'frasco', therapeutic_use: 'Broncodilatador para terapia respiratoria mediante nebulización.' },
  { name: 'Ambroxol 30mg/5ml Jarabe', unit: 'frasco', therapeutic_use: 'Mucolítico y expectorante para facilitar la eliminación de flemas.' },
  { name: 'Acetilcisteína 600mg', unit: 'sobre', therapeutic_use: 'Mucolítico para bronquitis, secreciones densas y congestión respiratoria.' },
  { name: 'Dextrometorfano Jarabe', unit: 'frasco', therapeutic_use: 'Antitusivo para alivio de tos seca irritativa.' },

  // Cardiovasculares, Diabetes y Crónicos
  { name: 'Losartán 50mg', unit: 'tab', therapeutic_use: 'Antihipertensivo ARA-II para control de presión arterial y protección renal.' },
  { name: 'Enalapril 10mg', unit: 'tab', therapeutic_use: 'Antihipertensivo IECA para hipertensión arterial e insuficiencia cardíaca.' },
  { name: 'Amlodipino 5mg', unit: 'tab', therapeutic_use: 'Antihipertensivo bloqueador de canales de calcio para hipertensión y angina.' },
  { name: 'Atenolol 50mg', unit: 'tab', therapeutic_use: 'Betabloqueante para hipertensión, arritmias y angina de pecho.' },
  { name: 'Furosemida 40mg', unit: 'tab', therapeutic_use: 'Diurético de asa para edema, hipertensión e insuficiencia cardíaca.' },
  { name: 'Furosemida 20mg/2ml Ampolla', unit: 'amp', therapeutic_use: 'Diurético inyectable para edema agudo e hipertensión de urgencia.' },
  { name: 'Atorvastatina 20mg', unit: 'tab', therapeutic_use: 'Hipolipemiante estatina para reducir colesterol LDL y triglicéridos.' },
  { name: 'Metformina 850mg', unit: 'tab', therapeutic_use: 'Antidiabético oral de primera línea para diabetes mellitus tipo 2.' },
  { name: 'Glibenclamida 5mg', unit: 'tab', therapeutic_use: 'Hipoglucemiante oral para control de glucosa en diabetes tipo 2.' },
  { name: 'Levotiroxina 50mcg', unit: 'tab', therapeutic_use: 'Hormona tiroidea sintética para tratamiento del hipotiroidismo.' },

  // Ginecología y Obstetricia
  { name: 'Clotrimazol 100mg Óvulos', unit: 'caja', therapeutic_use: 'Antimicótico vaginal para candidiasis vulvovaginal.' },
  { name: 'Clotrimazol 1% Crema', unit: 'tubo', therapeutic_use: 'Antimicótico tópico para infecciones por hongos en piel y mucosas.' },
  { name: 'Fluconazol 150mg', unit: 'cap', therapeutic_use: 'Antimicótico oral de dosis única para candidiasis vaginal y micosis.' },
  { name: 'Ácido Fólico 5mg', unit: 'tab', therapeutic_use: 'Suplemento vitamínico para prevención de defectos del tubo neural y anemia.' },
  { name: 'Sulfato Ferroso + Ácido Fólico', unit: 'tab', therapeutic_use: 'Suplemento de hierro para prevención y tratamiento de anemia ferropénica.' },
  { name: 'Oxitocina 10 UI Ampolla', unit: 'amp', therapeutic_use: 'Uterotónico inyectable para manejo obstétrico y control de hemorragia posparto.' },

  // Soluciones Parenterales, Sueros y Urgencias
  { name: 'Solución Fisiológica (Cloruro de Sodio 0.9%) 500ml', unit: 'frasco', therapeutic_use: 'Reposición de líquidos, electrolitos y dilución de medicamentos intravenosos.' },
  { name: 'Solución Fisiológica (Cloruro de Sodio 0.9%) 1000ml', unit: 'frasco', therapeutic_use: 'Hidratación parenteral y reposición de volumen en clínica y quirófano.' },
  { name: 'Ringer Lactato 1000ml', unit: 'frasco', therapeutic_use: 'Solución cristaloide balanceada para rehidratación y soporte quirúrgico.' },
  { name: 'Dextrosa al 5% 1000ml', unit: 'frasco', therapeutic_use: 'Solución glucosada intravenosa para aporte calórico e hidratación.' },
  { name: 'Complejo B Ampolla', unit: 'amp', therapeutic_use: 'Suplemento vitamínico neurotrópico para neuropatías, fatiga y sueroterapia.' },
  { name: 'Vitamina C (Ácido Ascórbico) 1g Ampolla', unit: 'amp', therapeutic_use: 'Antioxidante y soporte inmunológico para sueroterapia.' },
  { name: 'Lidocaína 2% sin Epinefrina Frasco', unit: 'frasco', therapeutic_use: 'Anestésico local para procedimientos menores, suturas y curaciones.' },
  { name: 'Lidocaína 2% con Epinefrina Frasco', unit: 'frasco', therapeutic_use: 'Anestésico local con vasoconstrictor para mayor duración en procedimientos.' },
  { name: 'Adrenalina (Epinefrina) 1mg/1ml Ampolla', unit: 'amp', therapeutic_use: 'Medicamento de emergencia para shock anafiláctico y paro cardiorrespiratorio.' },
  { name: 'Alcohol Medicinal 70% 1000ml', unit: 'frasco', therapeutic_use: 'Antiséptico y desinfectante de piel y superficies clínicas.' },
  { name: 'Povidona Yodada 10% Solución', unit: 'frasco', therapeutic_use: 'Antiséptico tópico para curación de heridas y preparación quirúrgica.' },
  { name: 'Agua Oxigenada 10 Vol.', unit: 'frasco', therapeutic_use: 'Antiséptico y limpiador de heridas superficiales.' },
  { name: 'Mupirocina 2% Ungüento', unit: 'tubo', therapeutic_use: 'Antibiótico tópico para infecciones bacterianas de la piel e impétigo.' },
  { name: 'Sulfadiazina de Plata 1% Crema', unit: 'tubo', therapeutic_use: 'Antimicrobiano tópico para prevención y tratamiento de infecciones en quemaduras.' },
];
