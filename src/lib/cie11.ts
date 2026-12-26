import { normalizar } from './normalizar'

// CIE-11 (OMS), Clasificación Internacional de Enfermedades, 11.ª revisión,
// estadísticas de mortalidad y morbilidad (MMS), versión 2026-01 en español.
// Este archivo lo genera un script a partir de los archivos oficiales de la OMS:
// FRECUENTES son los diagnósticos de consulta general que la app ya tenía en
// CIE-10, pasados a CIE-11 con la tabla oficial de equivalencias de la OMS
// (revisada a mano donde la equivalencia 1 a 1 era pobre). El catálogo completo
// (cie11-catalogo.json, capítulos 01 a 25) se carga solo al buscar un diagnóstico.

/** [código CIE-11, título oficial, texto CIE-10 de origen para la búsqueda] */
export const FRECUENTES: ReadonlyArray<readonly [string, string, string]> = [
  ["1A40.Z", "Gastroenteritis o colitis infecciosa sin especificación del agente infeccioso", "A09 Diarrea y gastroenteritis de presunto origen infeccioso"],
  ["1A2Z", "Virosis intestinales, sin especificación", "A08.4 Infección intestinal viral, sin otra especificación"],
  ["1A36.00", "Amebiasis aguda", "A06.0 Disentería amebiana aguda"],
  ["1A31", "Giardiasis", "A07.1 Giardiasis [lambliasis]"],
  ["1A07.Z", "Fiebre tifoidea, sin especificación", "A01.0 Fiebre tifoidea"],
  ["1B70.0Z", "Erisipela, sin especificación", "A46 Erisipela"],
  ["1D2Z", "Fiebre del dengue, sin especificación", "A90 Fiebre del dengue [dengue clásico]"],
  ["1D22", "Dengue grave", "A91 Fiebre del dengue hemorrágico"],
  ["1D40", "Enfermedad por el virus del Chikungunya", "A92.0 Enfermedad por virus Chikungunya"],
  ["1D48", "Enfermedad por el virus de Zika", "A92.5 Enfermedad por virus Zika"],
  ["1F00.0Z", "Infección mucocutánea por herpes simple, sin especificación", "B00.1 Dermatitis vesicular herpética (herpes labial)"],
  ["1E90.0", "Varicela sin complicaciones", "B01.9 Varicela sin complicaciones"],
  ["1E91.Z", "Herpes zóster, sin especificación", "B02.9 Herpes zóster sin complicaciones"],
  ["1F05.0", "Estomatitis vesicular enteroviral", "B08.4 Estomatitis vesicular enteroviral con exantema (mano, pie y boca)"],
  ["1H0Z", "Algunas enfermedades infecciosas o parasitarias, sin especificación", "B34.9 Infección viral, no especificada"],
  ["1F28.1", "Dermatofitosis de las uñas", "B35.1 Tiña de las uñas"],
  ["1F28.2", "Dermatofitosis del pie", "B35.3 Tiña del pie"],
  ["1F28.Y", "Otra dermatofitosis especificada", "B35.4 Tiña del cuerpo"],
  ["1F2D.0", "Pitiriasis versicolor", "B36.0 Pitiriasis versicolor"],
  ["1F23.0", "Candidiasis labial o de la mucosa bucal", "B37.0 Estomatitis candidiásica"],
  ["1F23.10", "Candidiasis vulvovaginal", "B37.3 Candidiasis de la vulva y de la vagina"],
  ["1F90.Z", "Infestación por gusanos parásitos, sin especificación", "B82.9 Parasitosis intestinal, sin otra especificación"],
  ["1G00.0", "Pediculosis de la cabeza", "B85.0 Pediculosis debida a Pediculus humanus capitis"],
  ["1G04.Z", "Sarna, sin especificación", "B86 Escabiosis"],
  ["RA01.0", "COVID-19, virus identificado", "U07.1 COVID-19, virus identificado"],
  ["1F05.1", "Faringitis vesicular enteroviral", "B08.5 Faringitis vesicular enteroviral (herpangina)"],
  ["AA80", "Otitis media aguda mucosa o serosa", "H65.0 Otitis media serosa aguda"],
  ["CA41.0", "Bronquiolitis aguda por virus respiratorio sincitial", "J21.0 Bronquiolitis aguda debida a virus sincitial respiratorio"],
  ["DA07.60", "Síndrome de la dentición", "K00.7 Síndrome de la erupción dentaria (dentición)"],
  ["MG44.10", "Retraso del desarrollo del niño", "R62.0 Retardo del desarrollo fisiológico esperado"],
  ["3A00.Z", "Anemia ferropénica, sin especificación", "D50.9 Anemia por deficiencia de hierro, sin otra especificación"],
  ["3A9Z", "Anemias u otros trastornos de los eritocitos, sin especificación", "D64.9 Anemia de tipo no especificado"],
  ["5A00.Z", "Hipotiroidismo, sin especificación", "E03.9 Hipotiroidismo, no especificado"],
  ["5A02.Z", "Tirotoxicosis, sin especificación", "E05.9 Tirotoxicosis, no especificada"],
  ["5A10", "Diabetes mellitus tipo 1", "E10.9 Diabetes mellitus insulinodependiente, sin mención de complicación"],
  ["5A11", "Diabetes mellitus tipo 2", "E11.9 Diabetes mellitus no insulinodependiente, sin mención de complicación"],
  ["5A80.1", "Síndrome del ovario poliquístico", "E28.2 Síndrome de ovario poliquístico"],
  ["5B57.Z", "Deficiencia de vitamina D, sin especificación", "E55.9 Deficiencia de vitamina D, no especificada"],
  ["5B81.Z", "Obesidad, sin especificación", "E66.9 Obesidad, no especificada"],
  ["5C80.00", "Hipercolesterolemia primaria", "E78.0 Hipercolesterolemia pura"],
  ["5C80.1", "Hipertrigliceridemia", "E78.1 Hipergliceridemia pura"],
  ["5C80.Z", "Hiperlipoproteinemia, sin especificación", "E78.5 Hiperlipidemia, no especificada"],
  ["5C55.0Y", "Otros trastornos especificados del metabolismo de las purinas", "E79.0 Hiperuricemia sin signos de artritis inflamatoria ni enfermedad tofácea"],
  ["5C70.Z", "Disminución del volumen, sin especificación", "E86 Depleción del volumen (deshidratación)"],
  ["5C77", "Hipopotasemia", "E87.6 Hipopotasemia"],
  ["MA18.0Z", "Hiperglucemia, sin especificación", "R73.9 Hiperglucemia, no especificada"],
  ["6A70.Z", "Trastorno depresivo de episodio único, sin especificación", "F32.9 Episodio depresivo, no especificado"],
  ["6B00", "Trastorno de ansiedad generalizada", "F41.1 Trastorno de ansiedad generalizada"],
  ["6B0Z", "Trastornos de ansiedad o relacionados con el miedo, sin especificación", "F41.9 Trastorno de ansiedad, no especificado"],
  ["6B43", "Trastorno de adaptación", "F43.2 Trastornos de adaptación"],
  ["7A0Z", "Trastornos de insomnio, sin especificación", "F51.0 Insomnio no orgánico G47.0 Trastornos del inicio y del mantenimiento del sueño [insomnios]"],
  ["6A05.Z", "Trastorno por hiperactividad con déficit de atención, sin especificación", "F90.0 Perturbación de la actividad y de la atención (TDAH)"],
  ["8A6Z", "Epilepsia o convulsiones, sin especificación", "G40.9 Epilepsia, tipo no especificado"],
  ["8A80.Z", "Migraña, sin especificación", "G43.9 Migraña, no especificada"],
  ["8A81.Z", "Cefalea tensional, sin especificación", "G44.2 Cefalea debida a tensión"],
  ["8B10.Z", "Accidente cerebral isquémico transitorio, sin especificación", "G45.9 Isquemia cerebral transitoria, sin otra especificación"],
  ["8B88.0", "Parálisis de Bell", "G51.0 Parálisis de Bell"],
  ["8C10.0", "Síndrome del túnel del carpo", "G56.0 Síndrome del túnel carpiano"],
  ["9A01.2Z", "Orzuelo, sin especificación", "H00.0 Orzuelo y otras inflamaciones profundas del párpado"],
  ["9A60.01", "Conjuntivitis atópica aguda", "H10.1 Conjuntivitis atópica aguda"],
  ["9A60.Z", "Conjuntivitis, sin especificación", "H10.9 Conjuntivitis, no especificada"],
  ["AA3Z", "Otitis externa, sin especificación", "H60.9 Otitis externa, sin otra especificación"],
  ["AA42", "Tapón de cerumen en el oído", "H61.2 Cerumen impactado"],
  ["AA8Z", "Otitis media no supurativa, sin especificación", "H65.9 Otitis media no supurativa, sin otra especificación"],
  ["AB0Z", "Otitis media, sin especificación", "H66.9 Otitis media, no especificada"],
  ["AB31.2", "Vértigo postural paroxístico benigno", "H81.1 Vértigo paroxístico benigno"],
  ["BA00.Z", "Hipertensión esencial, sin especificación", "I10 Hipertensión esencial (primaria)"],
  ["BA01", "Enfermedad cardíaca hipertensiva", "I11.9 Enfermedad cardíaca hipertensiva sin insuficiencia cardíaca"],
  ["BA40.Z", "Angina de pecho, sin especificación", "I20.9 Angina de pecho, no especificada"],
  ["BA5Z", "Cardiopatía isquémica crónica, sin especificación", "I25.9 Enfermedad isquémica crónica del corazón, no especificada"],
  ["BC81.3Z", "Fibrilación auricular, sin especificación", "I48.9 Fibrilación y aleteo auricular, no especificado"],
  ["BD1Z", "Insuficiencia cardíaca, sin especificación", "I50.9 Insuficiencia cardíaca, no especificada"],
  ["8B20", "Accidente cerebrovascular y se desconoce si es isquémico o hemorrágico", "I64 Accidente vascular encefálico agudo, no especificado como hemorrágico o isquémico"],
  ["BD74.1Z", "Venas varicosas de las extremidades inferiores, sin otra especificación", "I83.9 Venas varicosas de los miembros inferiores sin úlcera ni inflamación"],
  ["CA00", "Nasofaringitis aguda", "J00 Rinofaringitis aguda [resfriado común]"],
  ["CA01", "Sinusitis aguda", "J01.9 Sinusitis aguda, no especificada"],
  ["1B51", "Faringitis estreptocócica", "J02.0 Faringitis estreptocócica"],
  ["CA02.Z", "Faringitis aguda, sin especificación", "J02.9 Faringitis aguda, no especificada"],
  ["CA03.Z", "Amigdalitis aguda, sin especificación", "J03.9 Amigdalitis aguda, no especificada"],
  ["CA05.0", "Laringitis aguda", "J04.0 Laringitis aguda"],
  ["CA06.0", "Laringitis obstructiva aguda", "J05.0 Laringitis obstructiva aguda [crup]"],
  ["CA07.0", "Infección respiratoria aguda de las vías altas, sitio no especificado", "J06.9 Infección aguda de las vías respiratorias superiores, no especificada"],
  ["1E32", "Influenza por virus no identificado", "J11.1 Influenza con otras manifestaciones respiratorias, virus no identificado"],
  ["CA40.Z", "Neumonía, organismo sin especificación", "J18.9 Neumonía, no especificada"],
  ["CA42.Z", "Bronquitis aguda, sin especificación", "J20.9 Bronquitis aguda, no especificada"],
  ["CA41.Z", "Bronquiolitis aguda, sin especificación", "J21.9 Bronquiolitis aguda, no especificada"],
  ["CA08.0Z", "Rinitis alérgica, sin especificación", "J30.4 Rinitis alérgica, no especificada"],
  ["CA0A.Z", "Rinosinusitis crónica, sin especificación", "J32.9 Sinusitis crónica, no especificada"],
  ["CA0D", "Desviación del tabique nasal", "J34.2 Desviación del tabique nasal"],
  ["CA0F.Y", "Otras enfermedades crónicas especificadas de las amígdalas palatinas o faríngeas", "J35.0 Amigdalitis crónica"],
  ["CA22.Z", "Enfermedad pulmonar obstructiva crónica, sin especificación", "J44.9 Enfermedad pulmonar obstructiva crónica, no especificada"],
  ["CA23.02", "Asma alérgica sin complicaciones", "J45.0 Asma predominantemente alérgica"],
  ["CA23.32", "Asma no especificada sin complicaciones", "J45.9 Asma, no especificada"],
  ["DA08.0", "Caries dental", "K02.9 Caries dental, no especificada"],
  ["DA22.Z", "Enfermedad por reflujo gastroesofágico, sin especificación", "K21.9 Enfermedad del reflujo gastroesofágico sin esofagitis"],
  ["DA42.Z", "Gastritis, sin especificación", "K29.7 Gastritis, no especificada"],
  ["DD90.3", "Dispepsia funcional", "K30 Dispepsia"],
  ["DB10.Z", "Apendicitis, sin especificación", "K37 Apendicitis, no especificada"],
  ["DD51", "Hernia inguinal", "K40.9 Hernia inguinal unilateral o no especificada, sin obstrucción ni gangrena"],
  ["DD53", "Hernia umbilical", "K42.9 Hernia umbilical sin obstrucción ni gangrena"],
  ["1A40.0", "Gastroenteritis o colitis sin especificación del origen", "K52.9 Colitis y gastroenteritis no infecciosas, no especificadas"],
  ["DD91.0Z", "Síndrome del intestino irritable, sin especificación", "K58.9 Síndrome del colon irritable sin diarrea"],
  ["ME05.0", "Estreñimiento", "K59.0 Constipación"],
  ["DB6Z", "Hemorroides o trastornos venosos perianales, sin especificación", "K64.9 Hemorroides, no especificadas"],
  ["DB92.Z", "Hepatopatía grasa no alcohólica, sin especificación", "K76.0 Degeneración grasa del hígado, no clasificada en otra parte"],
  ["DC11.3", "Cálculo de la vesícula biliar sin colecistitis o colangitis", "K80.2 Cálculo de la vesícula biliar sin colecistitis"],
  ["DC12.0Z", "Colecistitis aguda, sin especificación", "K81.0 Colecistitis aguda"],
  ["1B72.Z", "Impétigo, sin especificación", "L01.0 Impétigo"],
  ["1B75.Z", "Foliculitis bacteriana profunda o absceso piógeno de la piel, sin especificación", "L02.9 Absceso cutáneo, furúnculo y ántrax de sitio no especificado"],
  ["1B70.Z", "Celulitis bacteriana, erisipela o linfangitis, sin especificación", "L03.9 Celulitis de sitio no especificado"],
  ["EA80.Z", "Eccema atópico, sin especificación", "L20.9 Dermatitis atópica, no especificada"],
  ["EA81.Z", "Dermatitis seborreica y afecciones relacionadas, sin especificación", "L21.9 Dermatitis seborreica, no especificada"],
  ["EH40.1Z", "Dermatosis del pañal infantil, sin especificación", "L22 Dermatitis del pañal"],
  ["EK00.Z", "Dermatitis alérgica de contacto, sin especificación", "L23.9 Dermatitis alérgica de contacto, de causa no especificada"],
  ["EA89", "Dermatitis eccematosa generalizada de tipo no especificado", "L30.9 Dermatitis, no especificada"],
  ["EA90.Z", "Psoriasis sin especificación", "L40.9 Psoriasis, no especificada"],
  ["EB05", "Urticaria de tipo no especificado", "L50.9 Urticaria, no especificada"],
  ["EE13.1Z", "Uña encarnada del dedo del pie, sin especificación", "L60.0 Uña encarnada"],
  ["ED80.Z", "Acné, sin especificación", "L70.0 Acné vulgar"],
  ["FA20.Z", "Artritis reumatoide, serología, sin especificación", "M06.9 Artritis reumatoide, no especificada"],
  ["FA25.2Z", "Gota, sin especificación", "M10.9 Gota, no especificada"],
  ["FA01.Z", "Osteoartritis de la rodilla, sin especificación", "M17.9 Gonartrosis, no especificada"],
  ["FA0Z", "Osteoartritis, sin especificación", "M19.9 Artrosis, no especificada"],
  ["ME82", "Dolor articular", "M25.5 Dolor en articulación"],
  ["ME84.0", "Dolor de la columna cervical", "M54.2 Cervicalgia"],
  ["ME84.20", "Lumbago con ciática", "M54.4 Lumbago con ciática"],
  ["ME84.2Z", "Dolor lumbar, sin especificación", "M54.5 Lumbago no especificado"],
  ["FB53.1", "Síndrome del manguito rotador", "M75.1 Síndrome del manguito rotatorio"],
  ["FB55.1", "Epicondilitis lateral del codo", "M77.1 Epicondilitis lateral"],
  ["FB56.2", "Mialgia", "M79.1 Mialgia"],
  ["MG30.01", "Dolor generalizado crónico", "M79.7 Fibromialgia"],
  ["FB83.1Z", "Osteoporosis, sin especificación", "M81.9 Osteoporosis, no especificada"],
  ["GB61.Z", "Enfermedad renal crónica, sin especificación de grado", "N18.9 Enfermedad renal crónica, no especificada"],
  ["GB70.0Z", "Cálculo del riñón, sin especificación", "N20.0 Cálculo del riñón"],
  ["MF56", "Cólico nefrítico", "N23 Cólico renal, no especificado"],
  ["GC00.1", "Cistitis infecciosa", "N30.0 Cistitis aguda"],
  ["GC08.Z", "Infección urinaria, localización y microbio patógeno no especificados", "N39.0 Infección de vías urinarias, sitio no especificado"],
  ["GA90", "Hiperplasia de la próstata", "N40 Hiperplasia de la próstata"],
  ["GA91.Y", "Otra inflamación especificada y otras enfermedades de la próstata", "N41.0 Prostatitis aguda"],
  ["GA05.Z", "Enfermedades inflamatorias pélvicas femeninas, sin especificación", "N73.9 Enfermedad inflamatoria pélvica femenina, no especificada"],
  ["GA02.0", "Vaginitis aguda", "N76.0 Vaginitis aguda"],
  ["GA20.0Z", "Amenorrea, sin especificación", "N91.2 Amenorrea, sin otra especificación"],
  ["GA20.50", "Sangrado menstrual abundante", "N92.0 Menstruación excesiva y frecuente con ciclo regular"],
  ["GA34.3", "Dismenorrea", "N94.6 Dismenorrea, no especificada"],
  ["GA30.00", "Estados de menopausia o de climaterio femenino", "N95.1 Estados menopáusicos y climatéricos femeninos"],
  ["JA60.0", "Hiperemesis gravídica leve", "O21.0 Hiperemesis gravídica leve"],
  ["KA87.Z", "Hiperbilirrubinemia neonatal, sin especificación", "P59.9 Ictericia neonatal, no especificada"],
  ["MD12", "Tos", "R05 Tos"],
  ["MD11.5", "Disnea", "R06.0 Disnea"],
  ["MD30.Z", "Dolor en el pecho, sin especificación", "R07.4 Dolor en el pecho, no especificado"],
  ["MD81.4", "Dolor abdominal de otro tipo y de tipo no especificado", "R10.4 Otros dolores abdominales y los no especificados"],
  ["MD90", "Náuseas o vómitos", "R11 Náusea y vómito"],
  ["ME62", "Erupción cutánea aguda de naturaleza incierta o no especificada", "R21 Salpullido y otras erupciones cutáneas no específicas"],
  ["MF50.4Z", "Hematuria, sin especificación", "R31 Hematuria, no especificada"],
  ["MF55", "Poliuria", "R35 Poliuria"],
  ["MB48.Z", "Mareo o vértigo, sin especificación", "R42 Mareo y desvanecimiento"],
  ["MG26", "Fiebre de otro origen o de origen desconocido", "R50.9 Fiebre, no especificada"],
  ["8A8Z", "Trastornos de cefalea, sin especificación", "R51 Cefalea"],
  ["MG3Z", "Dolor, sin especificación", "R52.9 Dolor, no especificado"],
  ["MG22", "Cansancio", "R53 Malestar y fatiga"],
  ["MG29.0", "Edema localizado", "R60.0 Edema localizado"],
  ["MG43.5", "Adelgazamiento excesivo", "R63.4 Pérdida anormal de peso"],
  ["NC54.6Z", "Distensión o esguince de la muñeca, sin especificación", "S63.5 Esguince y torcedura de la muñeca"],
  ["ND14.7Z", "Distensión o esguince de tobillo, sin especificación", "S93.4 Esguince y torcedura del tobillo"],
  ["ND56.0", "Traumatismo superficial en región no especificada del cuerpo", "T14.0 Traumatismo superficial de región no especificada del cuerpo"],
  ["ND56.1", "Herida abierta de región del cuerpo no especificada", "T14.1 Herida de región no especificada del cuerpo"],
  ["4A8Z", "Afecciones alérgicas o de hipersensibilidad, sin especificación", "T78.4 Alergia no especificada"],
  ["QA00.0", "Examen médico general del adulto", "Z00.0 Examen médico general"],
  ["QA00.1", "Examen de salud de rutina del niño", "Z00.1 Control de salud de rutina del niño"],
  ["QA00.9", "Examen ginecológico", "Z01.4 Examen ginecológico (general) (de rutina)"],
  ["QA01.7", "Emisión de certificado médico", "Z02.7 Extensión de certificado médico"],
  ["QA07.Z", "Examen de seguimiento después de tratamiento por afecciones que no son neoplasias malignas, sin especificación", "Z09.9 Examen de seguimiento consecutivo a tratamiento por afección no especificada"],
  ["QA0A.10", "Examen especial de detección de diabetes mellitus", "Z13.1 Examen de pesquisa especial para diabetes mellitus"],
  ["QA21.1", "Contacto con los servicios de salud para asesoramiento o consejo general sobre anticoncepción", "Z30.0 Consejo y asesoramiento general sobre la anticoncepción"],
  ["QA42.Z", "Supervisión de embarazo normal, sin especificación", "Z34.9 Supervisión de embarazo normal no especificado"],
  ["QA10", "Contacto con los servicios de salud para vigilancia o asesoramiento dietético", "Z71.3 Consulta y supervisión de la dieta"],
  ["QE13", "Uso de tabaco", "Z72.0 Problemas relacionados con el uso del tabaco"],
  ["QB92", "Contacto con los servicios de salud para renovar una receta", "Z76.0 Consulta para repetición de receta"],
  ["1D20", "Dengue sin signos de alarma", "dengue"],
  ["1D21", "Dengue con signos de alarma", "dengue"],
]

/** Equivalencia CIE-10 → CIE-11 de los códigos que la app usaba antes. */
export const CIE10_A_CIE11: Readonly<Record<string, string>> = {
  "A09": "1A40.Z",
  "A08.4": "1A2Z",
  "A06.0": "1A36.00",
  "A07.1": "1A31",
  "A01.0": "1A07.Z",
  "A46": "1B70.0Z",
  "A90": "1D2Z",
  "A91": "1D22",
  "A92.0": "1D40",
  "A92.5": "1D48",
  "B00.1": "1F00.0Z",
  "B01.9": "1E90.0",
  "B02.9": "1E91.Z",
  "B08.4": "1F05.0",
  "B34.9": "1H0Z",
  "B35.1": "1F28.1",
  "B35.3": "1F28.2",
  "B35.4": "1F28.Y",
  "B36.0": "1F2D.0",
  "B37.0": "1F23.0",
  "B37.3": "1F23.10",
  "B82.9": "1F90.Z",
  "B85.0": "1G00.0",
  "B86": "1G04.Z",
  "U07.1": "RA01.0",
  "B08.5": "1F05.1",
  "H65.0": "AA80",
  "J21.0": "CA41.0",
  "K00.7": "DA07.60",
  "R62.0": "MG44.10",
  "D50.9": "3A00.Z",
  "D64.9": "3A9Z",
  "E03.9": "5A00.Z",
  "E05.9": "5A02.Z",
  "E10.9": "5A10",
  "E11.9": "5A11",
  "E28.2": "5A80.1",
  "E55.9": "5B57.Z",
  "E66.9": "5B81.Z",
  "E78.0": "5C80.00",
  "E78.1": "5C80.1",
  "E78.5": "5C80.Z",
  "E79.0": "5C55.0Y",
  "E86": "5C70.Z",
  "E87.6": "5C77",
  "R73.9": "MA18.0Z",
  "F32.9": "6A70.Z",
  "F41.1": "6B00",
  "F41.9": "6B0Z",
  "F43.2": "6B43",
  "F51.0": "7A0Z",
  "F90.0": "6A05.Z",
  "G40.9": "8A6Z",
  "G43.9": "8A80.Z",
  "G44.2": "8A81.Z",
  "G45.9": "8B10.Z",
  "G47.0": "7A0Z",
  "G51.0": "8B88.0",
  "G56.0": "8C10.0",
  "H00.0": "9A01.2Z",
  "H10.1": "9A60.01",
  "H10.9": "9A60.Z",
  "H60.9": "AA3Z",
  "H61.2": "AA42",
  "H65.9": "AA8Z",
  "H66.9": "AB0Z",
  "H81.1": "AB31.2",
  "I10": "BA00.Z",
  "I11.9": "BA01",
  "I20.9": "BA40.Z",
  "I25.9": "BA5Z",
  "I48.9": "BC81.3Z",
  "I50.9": "BD1Z",
  "I64": "8B20",
  "I83.9": "BD74.1Z",
  "J00": "CA00",
  "J01.9": "CA01",
  "J02.0": "1B51",
  "J02.9": "CA02.Z",
  "J03.9": "CA03.Z",
  "J04.0": "CA05.0",
  "J05.0": "CA06.0",
  "J06.9": "CA07.0",
  "J11.1": "1E32",
  "J18.9": "CA40.Z",
  "J20.9": "CA42.Z",
  "J21.9": "CA41.Z",
  "J30.4": "CA08.0Z",
  "J32.9": "CA0A.Z",
  "J34.2": "CA0D",
  "J35.0": "CA0F.Y",
  "J44.9": "CA22.Z",
  "J45.0": "CA23.02",
  "J45.9": "CA23.32",
  "K02.9": "DA08.0",
  "K21.9": "DA22.Z",
  "K29.7": "DA42.Z",
  "K30": "DD90.3",
  "K37": "DB10.Z",
  "K40.9": "DD51",
  "K42.9": "DD53",
  "K52.9": "1A40.0",
  "K58.9": "DD91.0Z",
  "K59.0": "ME05.0",
  "K64.9": "DB6Z",
  "K76.0": "DB92.Z",
  "K80.2": "DC11.3",
  "K81.0": "DC12.0Z",
  "L01.0": "1B72.Z",
  "L02.9": "1B75.Z",
  "L03.9": "1B70.Z",
  "L20.9": "EA80.Z",
  "L21.9": "EA81.Z",
  "L22": "EH40.1Z",
  "L23.9": "EK00.Z",
  "L30.9": "EA89",
  "L40.9": "EA90.Z",
  "L50.9": "EB05",
  "L60.0": "EE13.1Z",
  "L70.0": "ED80.Z",
  "M06.9": "FA20.Z",
  "M10.9": "FA25.2Z",
  "M17.9": "FA01.Z",
  "M19.9": "FA0Z",
  "M25.5": "ME82",
  "M54.2": "ME84.0",
  "M54.4": "ME84.20",
  "M54.5": "ME84.2Z",
  "M75.1": "FB53.1",
  "M77.1": "FB55.1",
  "M79.1": "FB56.2",
  "M79.7": "MG30.01",
  "M81.9": "FB83.1Z",
  "N18.9": "GB61.Z",
  "N20.0": "GB70.0Z",
  "N23": "MF56",
  "N30.0": "GC00.1",
  "N39.0": "GC08.Z",
  "N40": "GA90",
  "N41.0": "GA91.Y",
  "N73.9": "GA05.Z",
  "N76.0": "GA02.0",
  "N91.2": "GA20.0Z",
  "N92.0": "GA20.50",
  "N94.6": "GA34.3",
  "N95.1": "GA30.00",
  "O21.0": "JA60.0",
  "P59.9": "KA87.Z",
  "R05": "MD12",
  "R06.0": "MD11.5",
  "R07.4": "MD30.Z",
  "R10.4": "MD81.4",
  "R11": "MD90",
  "R21": "ME62",
  "R31": "MF50.4Z",
  "R35": "MF55",
  "R42": "MB48.Z",
  "R50.9": "MG26",
  "R51": "8A8Z",
  "R52.9": "MG3Z",
  "R53": "MG22",
  "R60.0": "MG29.0",
  "R63.4": "MG43.5",
  "S63.5": "NC54.6Z",
  "S93.4": "ND14.7Z",
  "T14.0": "ND56.0",
  "T14.1": "ND56.1",
  "T78.4": "4A8Z",
  "Z00.0": "QA00.0",
  "Z00.1": "QA00.1",
  "Z01.4": "QA00.9",
  "Z02.7": "QA01.7",
  "Z09.9": "QA07.Z",
  "Z13.1": "QA0A.10",
  "Z30.0": "QA21.1",
  "Z34.9": "QA42.Z",
  "Z71.3": "QA10",
  "Z72.0": "QE13",
  "Z76.0": "QB92",
}

const PEDIATRIA = new Set(["1A2Z", "1F05.0", "1F05.1", "AA80", "CA06.0", "CA41.0", "CA41.Z", "DA07.60", "EH40.1Z", "KA87.Z", "MG44.10", "QA00.1"])
export { normalizar }

export interface ResultadoCie {
  codigo: string
  descripcion: string
}

interface Entrada extends ResultadoCie {
  clave: string
  codigoPlano: string
}

const plano = (codigo: string) => codigo.replace(/\./g, '').toUpperCase()

const INDICE_FRECUENTES: Entrada[] = FRECUENTES.map(([codigo, descripcion, origen]) => ({
  codigo,
  descripcion,
  codigoPlano: plano(codigo),
  clave: normalizar(`${codigo} ${descripcion} ${origen}${PEDIATRIA.has(codigo) ? ' pediatria' : ''}`),
}))

let indiceCompleto: Entrada[] | null = null
let cargando: Promise<void> | null = null

/** Carga una sola vez el catálogo CIE-11 completo (unos 17 000 códigos). */
export function cargarCatalogoCie11(): Promise<void> {
  if (indiceCompleto) return Promise.resolve()
  cargando ??= import('./cie11-catalogo.json')
    .then((m) => {
      const datos = (m.default ?? m) as unknown as [string, string][]
      indiceCompleto = datos.map(([codigo, descripcion]) => ({
        codigo,
        descripcion,
        codigoPlano: plano(codigo),
        clave: normalizar(`${codigo} ${descripcion}`),
      }))
    })
    .catch(() => {
      cargando = null
    })
  return cargando
}

export function catalogoCie11Cargado() {
  return indiceCompleto !== null
}

/**
 * Busca por código CIE-11 ("CA02"), por el código CIE-10 de siempre ("J02",
 * solo en los frecuentes) o por palabras en cualquier orden ("faring agud").
 * Primero los diagnósticos frecuentes y después el resto del catálogo.
 */
export function buscarCie11(consulta: string, limite = 8): ResultadoCie[] {
  const q = normalizar(consulta)
  if (!q) return []
  const palabras = q.split(/\s+/)
  const codigoQ = plano(q.replace(/\s+/g, ''))
  // 0: el codigo empieza igual · 1: todas las palabras empiezan una palabra del titulo
  // 2: las palabras aparecen dentro de otra (cistitis en colecistitis) · -1: no coincide
  const nivel = (d: Entrada) => {
    if (d.codigoPlano.startsWith(codigoQ)) return 0
    if (palabras.every((p) => d.clave.startsWith(p) || d.clave.includes(` ${p}`))) return 1
    if (palabras.every((p) => d.clave.includes(p))) return 2
    return -1
  }

  const salida: ResultadoCie[] = []
  const usados = new Set<string>()
  const listas = [INDICE_FRECUENTES, indiceCompleto ?? []]
  const conNivel = listas.map((lista) => lista.map((d) => ({ d, n: nivel(d) })).filter((x) => x.n >= 0))
  // frecuentes antes que el resto del catalogo, dentro de cada nivel
  for (const n of [0, 1, 2]) {
    for (const lista of conNivel) {
      for (const x of lista) {
        if (x.n !== n || usados.has(x.d.codigo)) continue
        if (salida.length >= limite) return salida
        usados.add(x.d.codigo)
        salida.push({ codigo: x.d.codigo, descripcion: x.d.descripcion })
      }
    }
  }
  return salida
}

/** Los códigos CIE-10 son letra + dos dígitos (J02.9); en CIE-11 el 2.º carácter es letra (CA02.Z). */
export function esCodigoCie10(codigo: string | null | undefined) {
  return !!codigo && /^[A-Z]\d\d(\.\w+)?$/i.test(codigo.trim())
}

/** «CIE-11» o «CIE-10» según el formato del código guardado. */
export function sistemaDelCodigo(codigo: string) {
  return esCodigoCie10(codigo) ? 'CIE-10' : 'CIE-11'
}

/**
 * Pasa a CIE-11 un diagnóstico con código CIE-10 de la lista anterior de la app
 * (plantillas guardadas antes del cambio). Si no hay equivalencia, queda igual.
 */
export function aCie11<T extends { codigo: string | null; descripcion: string }>(d: T): T {
  if (!esCodigoCie10(d.codigo)) return d
  const nuevo = CIE10_A_CIE11[d.codigo!.trim().toUpperCase()]
  if (!nuevo) return d
  const frecuente = FRECUENTES.find(([c]) => c === nuevo)
  return { ...d, codigo: nuevo, descripcion: frecuente ? frecuente[1] : d.descripcion }
}
