const readline = require('node:readline').promises

const FILES = 6
const COLUMNES = 10
const NUM_MINES = 8
const MINES_PER_QUADRANT = 2

// Lletres de les files: A..F
const LLETRES = 'ABCDEF'

const AJUDA = `Comandes disponibles:
  B2            Destapa la casella B2 (lletra de fila + número de columna)
  B2 flag       Posa o treu una bandera a B2 (també: bandera)
  trampes       Mostra o amaga les mines (també: cheat)
  ajuda         Mostra aquesta llista (també: help)`

// Retorna un numero aleatori entre min i max (tots dos inclosos)
function aleatori(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min
}

// Crea un tauler buit de FILES x COLUMNES
function creaTauler() {
    const tauler = []
    for (let x = 0; x < FILES; x++) {
        const fila = []
        for (let y = 0; y < COLUMNES; y++) {
            fila.push({ mina: false, descoberta: false, bandera: false })
        }
        tauler.push(fila)
    }
    return tauler
}

// Genera les mines: exactament 2 a cada quadrant (4 quadrants x 2 = 8 mines)
// Quadrants: files A-C / D-F i columnes 0-4 / 5-9
function generaMines(tauler) {
    for (let qx = 0; qx < 2; qx++) {
        for (let qy = 0; qy < 2; qy++) {
            let colocades = 0
            while (colocades < MINES_PER_QUADRANT) {
                const x = qx * 3 + aleatori(0, 2)
                const y = qy * 5 + aleatori(0, 4)
                if (!tauler[x][y].mina) {
                    tauler[x][y].mina = true
                    colocades++
                }
            }
        }
    }
}

// Mou la mina de (x, y) a una posició buida aleatòria del mateix quadrant
// (així es manté el mínim de 2 mines per quadrant)
function movMina(tauler, x, y) {
    const qx = x < 3 ? 0 : 1
    const qy = y < 5 ? 0 : 1
    tauler[x][y].mina = false
    while (true) {
        const nx = qx * 3 + aleatori(0, 2)
        const ny = qy * 5 + aleatori(0, 4)
        if (!tauler[nx][ny].mina && !(nx === x && ny === y)) {
            tauler[nx][ny].mina = true
            return
        }
    }
}

function esDinsLimits(x, y) {
    return x >= 0 && x < FILES && y >= 0 && y < COLUMNES
}

// Compta les mines de les 8 caselles al voltant de (x, y)
function comptaMinesAdjacents(tauler, x, y) {
    let total = 0
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            if (dx === 0 && dy === 0) continue
            if (esDinsLimits(x + dx, y + dy) && tauler[x + dx][y + dy].mina) {
                total++
            }
        }
    }
    return total
}

// Retorna 'true' si explota, 'false' altrament
function destapaCasella(tauler, x, y, esPrimeraJugada, esJugadaUsuari) {
    if (!esDinsLimits(x, y)) return false
    const casella = tauler[x][y]
    if (casella.descoberta || casella.bandera) return false

    if (casella.mina) {
        if (esPrimeraJugada) {
            movMina(tauler, x, y)
        } else if (esJugadaUsuari) {
            return true // Explosió
        } else {
            return false // No explota durant la recursivitat
        }
    }

    const numMines = comptaMinesAdjacents(tauler, x, y)
    casella.descoberta = true
    casella.numMines = numMines

    if (numMines === 0) {
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                if (dx === 0 && dy === 0) continue
                destapaCasella(tauler, x + dx, y + dy, false, false)
            }
        }
    }

    return false
}

// Retorna el text d'una casella
function simbol(casella, mostraMines) {
    if (mostraMines && casella.mina) return '*'
    if (casella.bandera) return '#'
    if (!casella.descoberta) return '·'
    return casella.numMines === 0 ? ' ' : String(casella.numMines)
}

// Pinta el tauler; si 'mostraMines' és true, les mines es veuen amb '*'
// Si 'costat' és true, es mostren els dos taulers un al costat de l'altre
function pintaTauler(tauler, mostraMines, costat) {
    const capcalera = ' ' + '0123456789'
    console.log(costat ? `${capcalera}      ${capcalera}` : capcalera)
    for (let x = 0; x < FILES; x++) {
        let normal = LLETRES[x]
        let amb = LLETRES[x]
        for (let y = 0; y < COLUMNES; y++) {
            normal += simbol(tauler[x][y], false)
            amb += simbol(tauler[x][y], true)
        }
        if (costat) {
            console.log(`${normal}     ${amb}`)
        } else {
            console.log(mostraMines ? amb : normal)
        }
    }
}

// Comprova si totes les caselles sense mina estan descobertes
function hiHaVictoria(tauler) {
    for (const fila of tauler) {
        for (const casella of fila) {
            if (!casella.mina && !casella.descoberta) return false
        }
    }
    return true
}

// Converteix "B2" en {x, y}. Retorna null si no és vàlida
function parsejaCasella(text) {
    const m = /^([a-f])([0-9])$/i.exec(text)
    if (!m) return null
    return { x: LLETRES.indexOf(m[1].toUpperCase()), y: Number(m[2]) }
}

async function main() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    })

    const tauler = creaTauler()
    generaMines(tauler)

    let tirades = 0
    let trampes = false
    let acabat = false
    let guanyat = false

    console.log(AJUDA)
    console.log()

    try {
        while (!acabat) {
            pintaTauler(tauler, trampes, trampes)
            let entrada
            try {
                entrada = await rl.question('Escriu una comanda: ')
            } catch (error) {
                break // L'entrada s'ha tancat
            }

            const parts = entrada.trim().toLowerCase().split(/\s+/).filter(p => p !== '')
            if (parts.length === 0) continue

            const [primera, segona] = parts

            if (parts.length === 1 && (primera === 'help' || primera === 'ajuda')) {
                console.log(AJUDA)
            } else if (parts.length === 1 && (primera === 'cheat' || primera === 'trampes' || primera === 'trampa')) {
                trampes = !trampes
            } else {
                const pos = parsejaCasella(primera)
                if (!pos || parts.length > 2) {
                    console.log('Comanda no vàlida. Escriu "ajuda" per veure les comandes.')
                } else if (parts.length === 2) {
                    if (segona !== 'flag' && segona !== 'bandera') {
                        console.log('Comanda no vàlida. Escriu "ajuda" per veure les comandes.')
                    } else {
                        const casella = tauler[pos.x][pos.y]
                        if (casella.descoberta) {
                            console.log('Aquesta casella ja està descoberta.')
                        } else {
                            casella.bandera = !casella.bandera
                        }
                    }
                } else {
                    const casella = tauler[pos.x][pos.y]
                    if (casella.descoberta) {
                        console.log('Aquesta casella ja està descoberta.')
                    } else {
                        // Escollir una casella amb bandera la treu i la destapa
                        casella.bandera = false
                        const esPrimeraJugada = tirades === 0
                        tirades++
                        if (destapaCasella(tauler, pos.x, pos.y, esPrimeraJugada, true)) {
                            acabat = true
                        } else if (hiHaVictoria(tauler)) {
                            acabat = true
                            guanyat = true
                        }
                    }
                }
            }
        }
    } finally {
        rl.close()
    }

    if (acabat) {
        // Al final es mostren les mines destapades
        for (const fila of tauler) {
            for (const casella of fila) casella.bandera = false
        }
        pintaTauler(tauler, true, false)
        console.log(guanyat ? 'Has guanyat!' : 'Has perdut!')
        console.log(`Número de tirades: ${tirades}`)
    }
}

main()
