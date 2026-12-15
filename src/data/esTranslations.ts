export function normalizeTranslationKey(text: string): string {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export const MODE_TRANSLATIONS_ES: Record<string, string> = {
  // Competitivos y principales
  'Gem Grab': 'Atrapagemas',
  'Brawl Ball': 'Balón Brawl',
  'Hot Zone': 'Zona Restringida',
  Heist: 'Atraco',
  Knockout: 'Noqueo',
  Bounty: 'Caza Estelar',
  'Solo Showdown': 'Supervivencia (Solo)',
  'Duo Showdown': 'Supervivencia (Dúo)',
  'Trio Showdown': 'Supervivencia (Trío)',
  Duels: 'Duelos',
  Wipeout: 'Destrucción',
  'Basket Brawl': 'Baloncesto Brawl',
  'Volley Brawl': 'Vóley Brawl',
  Payload: 'Carga Explosiva',
  'Brawl Hockey': 'Hockey Brawl',
  'Super Hockey': 'Súper Hockey',
  'Brawl Arena': 'Arena Brawl',
  'Paint Brawl': 'Pintura Brawl',

  // Variantes 5c5, 2c2 y Trío
  'Gem Grab 5v5': 'Atrapagemas 5c5',
  'Brawl Ball 5v5': 'Balón Brawl 5c5',
  'Wipeout 5v5': 'Destrucción 5c5',
  'Knockout 5v5': 'Noqueo 5c5',
  'Gem Grab 2v2': 'Atrapagemas 2c2',
  'Brawl Ball 2v2': 'Balón Brawl 2c2',
  'Knockout 2v2': 'Noqueo 2c2',
  'Hot Zone 2v2': 'Zona Restringida 2c2',
  'Basket Brawl 2v2': 'Baloncesto Brawl 2c2',
  'Brawl Hockey 2v2': 'Hockey Brawl 2c2',
  'Special Delivery 2v2': 'Entrega Especial 2c2',
  'Trio Gem Grab': 'Atrapagemas (Trío)',
  'Trio Wipeout': 'Destrucción (Trío)',

  // Modos especiales y eventos temporales
  'Big Game': 'Megabrawl',
  'Robo Rumble': 'Pelea Robótica',
  'Boss Fight': 'Todos contra Uno',
  'Spirit Wars': 'Guerra de Espíritus',
  Takedown: 'Aniquilación',
  'Lone Star': 'Estrella Solitaria',
  'Present Plunder': 'Robo de Regalos',
  'Super City Rampage': 'Irrupción Urbana',
  'Carry The Gift': 'Entrega de Regalos',
  'Bot Drop': 'Lluvia de Robots',
  Hunters: 'Cazadores',
  'Last Stand': 'Último Bastión',
  'Trophy Escape': 'Fuga de Trofeos',
  'Godzilla City Smash': 'Destrucción Urbana (Godzilla)',
  'Drum Roll': 'Redoble de Tambores',
  'Soul Collector': 'Recolector de Almas',
  'Cleaning Duty': 'Limpieza a Fondo',
  'Solo Showdown Limbo': 'Supervivencia (Limbo)',
  'Knockout Limbo': 'Noqueo (Limbo)',
  'Special Delivery': 'Entrega Especial',
  'Token Run': 'Carrera de Fichas',
  'Treasure Hunt': 'Búsqueda del Tesoro',
  'Vip Hunt': 'Caza del VIP',
  'Samurai Smash': 'Choque Samurái',
  Dodgebrawl: 'Quemabrawl',
  'Subway Run': 'Carrera Subterránea',
  'Love Bombing': 'Lluvia de Amor',
  'Duo Mega Boss': 'Megajefe (Dúo)',
  'Safe Blast': 'Explosión de Caja',
  'Loaded Showdown': 'Supervivencia Cargada',
  'Loaded Duo Showdown': 'Supervivencia Cargada (Dúo)',
  'Mega Showdown': 'Mega Supervivencia',
  'Shadow Smash': 'Choque Sombrío',
  'Super Ball': 'Súper Balón',
  '5 Player Void Boss': 'Jefe del Vacío (5 jugadores)',
  'Food Fight': 'Guerra de Comida',
  'Mecha Guard': 'Guardia Meca',
  'Combat Cooking': 'Cocina de Combate',
  'Hide & Seek': 'El Escondite',
  'Mega Boss Duo (20 Player)': 'Megajefe (20 jugadores)',
  Siege: 'Asedio',
};

export const CLASS_TRANSLATIONS_ES: Record<string, string> = {
  Artillery: 'Artillería',
  Assassin: 'Asesino',
  Controller: 'Control',
  'Damage Dealer': 'Destructor',
  Marksman: 'Tiro de élite',
  Support: 'Apoyo',
  Tank: 'Tanque',
};

export const RARITY_TRANSLATIONS_ES: Record<string, string> = {
  Common: 'Inicial',
  Rare: 'Especial',
  'Super Rare': 'Superespecial',
  Epic: 'Épico',
  Mythic: 'Mítico',
  Legendary: 'Legendario',
  'Ultra Legendary': 'Ultra Legendario',
  Ultra: 'Ultra Legendario',
};

export const MAP_TRANSLATIONS_ES: Record<string, string> = {
  // === 39 mapas de metaBuilds.json + clásicos competitivos ===
  'Hard Rock Mine': 'Mina Rocosa',
  'Sneaky Fields': 'Campos Furtivos',
  'Shooting Star': 'Tiroteo Estelar',
  BellesRock: 'Roca de Belle',
  'Belles Rock': 'Roca de Belle',
  'Dueling Beetles': 'Duelo de Escarabajos',
  'Parallel Plays': 'Juegos Paralelos',
  'Ring Of Fire': 'Aro de Fuego',
  'Open Business': 'Negocio Abierto',
  'Safe Zone': 'Zona Segura',
  'Kaboom Canyon': 'Cañón Explosivo',
  'Bridge Too Far': 'Puente Muy Lejano',
  'Center Stage': 'Estadio Central',
  'Triple Dribble': 'Triple Drible',
  'Backyard Bowl': 'Patio Trasero',
  'Out In The Open': 'A Campo Abierto',
  'Flaring Phoenix': 'Fénix en Llamas',
  'Goldarm Gulch': 'Garganta del Brazo de Oro',
  'Layer Cake': 'Tarta de Capas',
  'Dry Season': 'Temporada Seca',
  Hideout: 'Escondite',
  'Hot Potato': 'Patata Caliente',
  'Pit Stop': 'Parada en Boxes',
  'Double Swoosh': 'Doble Swoosh',
  'Gem Fort': 'Fuerte de Gemas',
  Undermine: 'Cueva Subterránea',
  'Crystal Arcade': 'Arcada de Cristal',
  'Canal Grande': 'Canal Grande',
  'Acid Lakes': 'Lagos Ácidos',
  'Beach Ball': 'Pelota de Playa',
  'Cavern Churn': 'Cueva Profunda',
  'Deep End': 'Aguas Profundas',
  'Double Trouble': 'Doble Dilema',
  'Feast Or Famine': 'Todo o Nada',
  'Flowing Springs': 'Manantial Caudaloso',
  'No Excuses': 'Sin Excusas',
  'Open Space': 'Espacio Abierto',
  'Pinball Dreams': 'Sueños de Pinball',
  'Rockwall Brawl': 'Castillos de Ladrillo',
  'Skull Creek': 'Arroyo Calavera',
  'Snake Pit': 'Foso de Serpientes',
  Watermelons: 'Sandías Frescas',

  // === Resto de mapas habilitados en Brawlify (Ranked 3v3, Supervivencia, Duelos y Eventos) ===
  '1-2-3 Play': 'Jugada del 1, 2, 3',
  'A Ballad About Minced Cutlets': 'Balada de las Chuletas Picadas',
  Abracadabra: 'Abracadabra',
  'Abyssal Assault': 'Asalto Abismal',
  Afterparty: 'Fiesta Posterior',
  'Afterpiece Arena': 'Arena Agonizante',
  Alchemy: 'Alquimia',
  'All Things Wicked': 'Maldad sin Fin',
  'Alley Oop': 'Alley Oop',
  'Ancestral Roots': 'Raíces Ancestrales',
  'Ancient Treasure': 'Tesoro Antiguo',
  Arabesque: 'Arabesco',
  'Arctic Ambush': 'Artimaña Ártica',
  'Arena Of Glory': 'Arena Gloriosa',
  Aridity: 'Planeta Árido',
  Atlas: 'Atlas',
  Attrition: 'Abrasión',
  'Back Shuffle': 'Un Paso Atrás',
  'Backnet Bonanza': 'Bonanza en la Red',
  'Backtrack Attack': 'Ataque en Retroceso',
  'Ball Hog': 'Acaparador',
  'Barrel Bluff': 'Engaño de Barriles',
  'Below Zero': 'Sendero Starr',
  'Big Battle Basin': 'Llanura de las Batallas',
  'Block Party': 'Bloqueo',
  'Bottom Two': 'Dúo Dramático',
  'Bouncy Bowl': 'Salto Sincronizado',
  'Brace For Impact': 'Prepárate para el Impacto',
  'Brawl Starrgate': 'Portal Estelar Brawl',
  'Brawlers Rift': 'Grieta del Brawler',
  Brawlerverse: 'Brawliverso',
  'Broiler Room': 'Parrilla Puntera',
  'Bustling Business': 'Regate Recurrente',
  'Cabin Fever': 'Torneo de Montaña',
  'Caged Hearts': 'Corazones Presos',
  'Call Of The Water': 'La Llamada del Agua',
  'Can You Dig It': '¿Puedes Cavar Aquí?',
  'Case Of The Mondays': 'Como un Lunes',
  Catacombs: 'Catacumbas',
  'Celestial Crusade': 'Cruzada Celestial',
  Chivalry: 'Buenos Modales',
  'Choo Choo Showdown': 'Supervivencia Ferroviaria',
  'Choral Chambers': 'Aposentos de Coral',
  'Cloud Kitchen': 'Cocina en las Nubes',
  'Cobblestone Swamp': 'Senderos Pantanosos',
  'Coin Flip': 'Cara o Cruz',
  'Cold Cash': 'Gemas Gélidas',
  'Cold Snap': 'Ola de Frío',
  'Cool Box': 'Caja Confidencial',
  'Copycat Carnival': 'Circo de Copias',
  'Core Of Orbit': 'Núcleo Orbital',
  'Corner Cave': 'Caverna Angular',
  'Corner Kickoff': 'Saque de Esquina',
  'Crab Claws': 'Pinzas de Cangrejo',
  'Crazy For Credits': 'Contienda de Créditos',
  Crescendo: 'Crescendo',
  'Crimson Divide': 'División Carmesí',
  'Crossing The Coast': 'Encrucijada en la Costa',
  'Crush & Burn': 'Vínculo Ardiente',
  'Crystal Eye Castle': 'Castillo Ojo de Cristal',
  'Damage Destructor': 'Destructor de Daño',
  Deadlock: 'Formación Amarrategui',
  'Deathcap Trap': 'Trampa Fúngica',
  Deathmatch: 'Combate Definitivo',
  'Diagonal Dribble': 'Regate en Diagonal',
  'Divine Descent': 'Descenso Divino',
  'Dodge Or Die': 'Esquiva o Muere',
  'Dont Turn Around': 'No te Des la Vuelta',
  'Doom Shroom': 'Setas Sospechosas',
  Doppelzone: 'Zona de Reflejos',
  'Double Decker': 'Doble Piso',
  'Dungeon Train': 'Tren Mazmorra',
  'Eating Good': '¡Buen Provecho!',
  'Excellent Excavations': 'Excavaciones Excelentes',
  'Extreme Nonchalance': 'Calma Extrema',
  'False Sense Of Security': 'Falsa Sensación de Seguridad',
  'Fast Blast Alley': 'Callejón Explosivo',
  'Feel The Shock': 'Siente la Descarga',
  'Final Four': 'Cuarteto Final',
  'Final Frontier': 'Frontera Final',
  'Fishing Bed': 'Pesca Cómoda',
  Floater: 'Suspensión',
  'Flute Chutes': 'Cambio de Banda',
  'Flying Fantasies': 'Despegue y Aterrizaje',
  'Fortress Fall': 'Caída de la Fortaleza',
  'Four Levels': 'Cuatro Niveles',
  'Foursquare Fortress': 'Fortaleza Cuadrada',
  'Fox In The Box': 'Zorro en el Área',
  'Frostbite Rink': 'Pista Helada',
  'Frosty Tracks': 'Pistas Heladas',
  Fuseyard: 'Patio de Mechas',
  'Gated Community': 'Comunidad Cerrada',
  'Gg 2.0': 'G.G. 2.0',
  Goalies: 'Guardametas',
  'Goalmouth Scramble': 'Formación Arriesgada',
  'Golden Bay': 'Bahía Dorada',
  'Grab The Moment': 'Ocasión Clarísima',
  'Grass Knot': 'Nudo de Hierba',
  'Gunpowder Gangway': 'Pasarela de Pólvora',
  'H For...': 'H de...',
  'H Is For Holiday': 'Hockey Festivo',
  'Healthy Middle Ground': 'Punto Medio Saludable',
  'Hee Hee': 'Carcajada Histérica',
  'Hellish Harvest': 'Cosecha Infernal',
  'Hello Always Ends With A Goodbye': 'No hay Saludo sin Despedida',
  'Hidden In Plain Sight': 'Oculto a Plena Vista',
  'Hide Tide': 'Marea Oculta',
  'Hideout Havoc': 'Caos en el Escondite',
  'Hit And Run': 'Atropello con Fuga',
  'Hoop Boot Hill': 'Colina Cautivadora',
  'Hot Maze': 'Laberinto Ardiente',
  'Hot Tubs': 'Termas Turbulentas',
  'Huddle Puddle': 'Charco de Reunión',
  'Hug Or Hurl': 'Abraza o Lanza',
  'Hyacinth House': 'Morada de Jacintos',
  Hyperspace: 'Hiperespacio',
  'Icy Ice Park': 'Parque Congelado',
  'Illusion Alley': 'Valle de Espejismos',
  'Imposter Pathway': 'Senda del Impostor',
  'Impossible Arena': 'Estadio Imposible',
  'In Demand': 'Muy Solicitado',
  'In The Liminal': 'Al Límite',
  'Infernal Invasion': 'Invasión Infernal',
  'Insane Streamer': 'Corriente Colosal',
  'Insert Victory': 'Tirada Victoriosa',
  'Invaded Space': 'Espacio Ocupado',
  'Island Of Finality': 'Isla del Fin',
  Jedna: 'Jedna',
  'Journey Of A Thousand Steps': 'Travesía Interminable',
  'Jump To Conclusions': 'Conclusiones Precipitadas',
  'Jumpscare Lair': 'Guarida del Sobresalto',
  'Jungle Ball': 'Juego de la Selva',
  'Jungle Top': 'Selva Silvestre',
  'Just Another Race To Anywhere': 'Ruta hacia lo Desconocido',
  'Kaiju Lake': 'Lago del Kaiju',
  'Keepers Corner': 'Centro al Primer Palo',
  'Kickoff Coliseum': 'Coliseo de las Patadas',
  'Kiss Kaboom': 'Beso Explosivo',
  'Knockout Grounds': 'Valle de las Batallas',
  Konnakol: 'Konnakol',
  'Kooky Gates': 'Portales Locos',
  Kroket: 'Callejón sin Salida',
  'Leaping Dogs': 'Cachorros Caprichosos',
  'Less Is More': 'Menos es Más',
  'Let Me Dance': 'Fiesta Frenética',
  'Lilygear Lake': 'Lago de los Lirios',
  'Lilypond Grove': 'Arboleda de Nenúfares',
  'Local Restaurants': 'Restaurantes Locales',
  'Loopy Line': 'Línea en Bucle',
  Lotus: 'Loto',
  'Lovers Lane': 'Rincón de los Enamorados',
  'Makeshift Scaffolding': 'Andamiaje Improvisado',
  'Massive Meltdown': 'Deshielo Desolador',
  'Match 1123581321': 'Partida n.º 1123581321',
  'Mega Bear Shade': 'Shade Oso (Megajefe)',
  'Mega Boss Duo': 'Megajefe (Dúo)',
  'Mega Boss Duo (20 Player)': 'Megajefe (20 jugadores)',
  'Mega Boss Duo (5 Player)': 'Megajefe (5 jugadores)',
  'Mega Brawlentines Angelo': 'Angelo de San Brawlentín (Megajefe)',
  'Mega Heartbroken Rico': 'Rico Corazón Roto (Megajefe)',
  'Mega Love Potion Squeak': 'Squeak Poción de Amor (Megajefe)',
  'Metro Mayhem': 'Caos en el Metro',
  'Middle Management': 'Mando Intermedio',
  'Midfield Madness': 'Locura en el Centro',
  'Mill & Chill': 'Cortar y Trocear',
  'Million Dollars': 'Millón de Dólares',
  'Mine All Mine': 'Mina Todo Mío',
  'Mirage Arena': 'Arena Espejismo',
  'Mirages Of Madness': 'Espejismos de Demencia',
  'Molten To The Core': 'Fundido Hasta la Médula',
  'Monkey Maze': 'Laberinto del Mono',
  'Moonbark Meadow': 'Prado Lunar',
  'Moonveil Mansion': 'Mansión Lunar',
  'Net Presence': 'Presencia ante la Red',
  'New Horizons': 'Nuevos Horizontes',
  'New Perspective': 'Nueva Perspectiva',
  'Nippy Narrows': 'Estrechos Gélidos',
  'No Good Deed': 'Se Acabaron las Buenas Acciones',
  'No Surrender': 'Sin Rendición',
  'North Park Station': 'Estación Parque Norte',
  'Nothing Suspicious': 'Nada Sospechoso',
  Nullscapes: 'Paisajes Nulos',
  Nutmeg: 'Caño',
  'On A Roll': 'En Racha',
  'Open Zone': 'Zona Abierta',
  'Opening Move': 'Toma de Contacto',
  'Overpower Outpost': 'Puesto Avanzado Sobrecargado',
  'Palette Hangout': 'Paleta de Encuentros',
  Pancake: 'Tortita',
  'Paper Jam': 'Atasco',
  'Paperback Pond': 'Estanque de Bolsillo',
  'Paralysis Pen': 'Parálisis Creativa',
  'Party For You': 'Fiesta Personalizada',
  Peekproof: 'A Prueba de Miradas',
  'Penalty Park': 'Parque de Penaltis',
  'Permafrost Bayou': 'Pantano Helado',
  'Perpetual Motion': 'Movimiento Perpetuo',
  'Photic Doom': 'Fatalidad Lumínica',
  Picturesque: 'Escenario Pintoresco',
  'Pinhole Punt': 'Cancha Peleona',
  'Pinned Down': 'Enemigo Inmovilizado',
  'Plain Text': 'Instrucciones Sencillas',
  Playmaker: 'Estrategia Excelsa',
  'Please Remain Standing': 'Permanezcan de Pie',
  'Pocket Pass': 'Pase',
  'Pocket Pleasures': 'Duelo Siberiano',
  'Polar Payoff': 'Paga Polar',
  'Pound Of Mass': 'Masa Pesada',
  'Power Alley': 'Pase Completo',
  'Priceless Cactus': 'Cactus Valioso',
  'Prize Pushing': 'Premio Gordo',
  'Public Transport': 'Transporte Público',
  'Pump It Up': 'A Todo Ritmo',
  'Quantum Kitchen': 'Cocina Cuántica',
  Quintillion: 'Trillón',
  'Radiant Rampage': 'Resplandor Radiante',
  'Raging Ocean': 'Océano Furioso',
  'Railroad Robbery': 'Asalto Ferroviario',
  Rastermind: 'Plan Maestro',
  'Reach For The Stars': 'El Cielo es el Límite',
  'Rebound Ring': 'Aro de Rebote',
  Reversal: 'Cambio',
  'Reverse Crossing': 'Cruce del Reverso',
  'Rice Field': 'Campo de Arroz',
  'Ring O Brawlin': 'Cuadrilátero Brawl',
  'Rooftop Runners': 'Corredores de Azotea',
  'Rustic Arcade': 'Salón Recreativo Rústico',
  'Rusty Rebound': 'Óleos Oxidados',
  'Safe Bet': 'Apuesta Segura',
  'Safety Center': 'Centro de Seguridad',
  'Satomi Springs': 'Manantial de Satomi',
  'Search And Destroy': 'Buscar y Destruir',
  Seeker: 'Exploración',
  'Seekret Passage': 'Pasaje Secreto',
  'Serpentshrine Island': 'Isla de las Serpientes',
  'Shrouding Serpent': 'Serpiente Serpenteante',
  'Siberian Stand Off': 'Duelo en Siberia',
  'Side By Side': 'Codo con Codo',
  'Side Hustle': 'Negocio Paralelo',
  'Side Quests': 'Misiones Secundarias',
  Sidetrack: 'Desvío Lateral',
  'Silver Highlands': 'Cordillera Plateada',
  'Silver Shadow Circus': 'Circo Sombrargéntea',
  'Singed Earth': 'Tierra Chamuscada',
  Skipyard: 'Solar del Salto',
  'Slam Dunk': 'Hundida',
  'Slay Bay': 'Bahía Letal',
  'Slippery Road': 'Carrera Resbaladiza',
  'Slippery Showdown': 'Enfrentamiento Escurridizo',
  'Slippery Slap': 'Golpe Resbaladizo',
  'Snowcone Square': 'Plaza del Granizado',
  'Solitary Deep Sea Fish': 'Abismo Abisal',
  'Spiraling Out': 'En Espiral',
  'Squish Court': 'Pista Aplastante',
  'Starfruit Supernova': 'Supernova Dulce',
  'Starr Garden': 'Jardín Starr',
  Starrburst: 'Estrellas Fragmentadas',
  'Stir Station': 'Estación de Mezcla',
  'Stockpile Stadium': 'Estadio Estelar',
  'Stone Skipping': 'Piedra al Aire',
  'Storage Sector': 'Sector de Almacén',
  'Streets With No Name': 'Calles sin Nombre',
  'Stroke Of Luck': 'Golpe de Suerte',
  'Strong Side': 'Lado Dominante',
  'Subway Turfers': 'Territorio Subterráneo',
  'Sunny Soccer': 'Fútbol Soleado',
  'Super Beach': 'Superplaya',
  'Super Center': 'Centro Congelado',
  Supercut: 'Gigagancho',
  'Survival Of The Meanest': 'Selección Antinatural',
  'T-Rail Rush': 'Carrera sobre Rieles',
  'Tasty Berry': 'Reyerta Refrescante',
  'Tax Evasion': 'Evasión Fiscal',
  'The Big Top': 'Alta Cumbre',
  'The Emptiness Machine': 'Máquina del Vacío',
  'The Great Mighty Lou': 'Lou, el Magnífico',
  'The Seven Pillars Of Humanity': 'Siete Pilares de la Humanidad',
  'The Smackdome': 'Cúpula de los Combates',
  'Thin Walls': 'Paredes de Papel',
  'Think Ahead': 'Plano de las Previsiones',
  'Ticket To Die': 'Billete hacia el Más Allá',
  'Tiger Leap': 'Salto Felino',
  'Time Flies': 'El Tiempo Vuela',
  'Tip Toe': 'Jugada Sigilosa',
  'Too Gimmicky 2': 'Sobrecarga de Ideas',
  'Toot Town': 'Ciudad del Silbato',
  'Train Erasure': 'Tren Borrado',
  'Trainbow Road': 'Senda Ferroviaria',
  'Tread Carefully': 'Pisa con Cuidado',
  'Treasure Island': 'Isla del Tesoro',
  'Treasure Marks The Spot': 'La X Marca el Tesoro',
  'Treasure Pressure': 'Minas de la Avaricia',
  'Triple Threat': 'Triple Amenaza',
  'Triple-Double': 'Tres Botes',
  Truth: 'Verdad',
  'Tuning Fork': 'Diapasón Desafinado',
  'Turbine Terrace': 'Terraza de las Turbinas',
  Turnover: 'Pase de Vuelta',
  'Twentyfive To Two': 'Duelo Desequilibrado',
  'Twisting Vines': 'Enredaderas Enrevesadas',
  'Under Pressure': 'Bajo Presión',
  Undercooked: 'Poco Hecho',
  'Underworld Uprising': 'Alzamiento del Inframundo',
  'Unhappy Arena': 'Arena Infeliz',
  'Violent Withdrawal': 'Retirada Violenta',
  'Walking On Hot Sand': 'Arenas Calientes',
  'Wall Hugging': 'Muro Protector',
  'Warriors Way': 'Camino del Guerrero',
  Waveform: 'Ondulaciones',
  'Web Of Shadows': 'Red de Tinieblas',
  'Whisper Vale': 'Valle Susurrante',
  'Wild Greens': 'Fortín del Comodín',
  'Wispwillow Ward': 'Bosque del Sauce Fatuo',
  'Wok & Roll': 'Wok y Roll',
  Woktopia: 'Villa Wok',
  Wonderland: 'País de las Maravillas',
  'You Gotta Push It': 'Hay que Empujarlo',
  'Zip Zap Zoom': 'Zis Zas Zum',
  'Zone Splitting': 'Gestión de Zonas',
};

const MODE_BY_NORM = new Map<string, string>();
for (const [en, es] of Object.entries(MODE_TRANSLATIONS_ES)) {
  MODE_BY_NORM.set(normalizeTranslationKey(en), es);
  MODE_BY_NORM.set(normalizeTranslationKey(es), es);
}

const CLASS_BY_NORM = new Map<string, string>();
for (const [en, es] of Object.entries(CLASS_TRANSLATIONS_ES)) {
  CLASS_BY_NORM.set(normalizeTranslationKey(en), es);
  CLASS_BY_NORM.set(normalizeTranslationKey(es), es);
}

const RARITY_BY_NORM = new Map<string, string>();
for (const [en, es] of Object.entries(RARITY_TRANSLATIONS_ES)) {
  RARITY_BY_NORM.set(normalizeTranslationKey(en), es);
  RARITY_BY_NORM.set(normalizeTranslationKey(es), es);
}

const MAP_BY_NORM = new Map<string, string>();
for (const [en, es] of Object.entries(MAP_TRANSLATIONS_ES)) {
  const normEn = normalizeTranslationKey(en);
  if (normEn && !MAP_BY_NORM.has(normEn)) {
    MAP_BY_NORM.set(normEn, es);
  }
}

export function translateModeName(mode: string): string {
  const clean = (mode ?? '').trim();
  if (!clean) return '';
  return MODE_TRANSLATIONS_ES[clean] ?? MODE_BY_NORM.get(normalizeTranslationKey(clean)) ?? clean;
}

export function translateClassName(cls: string): string {
  const clean = (cls ?? '').trim();
  if (!clean) return '';
  return CLASS_TRANSLATIONS_ES[clean] ?? CLASS_BY_NORM.get(normalizeTranslationKey(clean)) ?? clean;
}

export function translateRarityName(rarity: string): string {
  const clean = (rarity ?? '').trim();
  if (!clean) return '';
  return RARITY_TRANSLATIONS_ES[clean] ?? RARITY_BY_NORM.get(normalizeTranslationKey(clean)) ?? clean;
}

export function hasMapTranslation(mapName: string): boolean {
  const clean = (mapName ?? '').trim();
  if (!clean) return false;
  if (MAP_TRANSLATIONS_ES[clean]) return true;
  return MAP_BY_NORM.has(normalizeTranslationKey(clean));
}

export function translateMapName(mapName: string): string {
  const clean = (mapName ?? '').trim();
  if (!clean) return '';
  return MAP_TRANSLATIONS_ES[clean] ?? MAP_BY_NORM.get(normalizeTranslationKey(clean)) ?? clean;
}

export function getLocalizedMapLabel(mapName: string): {
  primary: string;
  englishRef: string | null;
} {
  const cleanEn = (mapName ?? '').trim();
  const translated = translateMapName(cleanEn);
  if (translated && normalizeTranslationKey(translated) !== normalizeTranslationKey(cleanEn)) {
    return {
      primary: translated,
      englishRef: cleanEn || null,
    };
  }
  return {
    primary: translated || cleanEn,
    englishRef: null,
  };
}

export function mapMatchesQuery(mapName: string, query: string): boolean {
  const cleanQuery = (query ?? '').trim();
  if (!cleanQuery) return true;
  const qNorm = normalizeTranslationKey(cleanQuery);
  const qLower = cleanQuery.toLowerCase();

  const enClean = (mapName ?? '').trim();
  const esClean = translateMapName(enClean);

  if (enClean.toLowerCase().includes(qLower) || esClean.toLowerCase().includes(qLower)) {
    return true;
  }
  if (!qNorm) return true;
  return (
    normalizeTranslationKey(enClean).includes(qNorm) ||
    normalizeTranslationKey(esClean).includes(qNorm)
  );
}
