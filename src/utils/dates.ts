
export const esDiaHabil= (dia : number)=> {
    if (dia > 0 && dia < 5) 
        return true;
    return false;
}

export const diaEsmayorQueHoy= (diaActual : number, index : number)=> {
    if ((diaActual + index) > diaActual) return true;
    return false;
}

export const offsetLunes= (dia : number, offset : number)=> {
    if (dia - offset == 1) return offset;
    return offsetLunes(dia, offset + 1);

}

export const encontrarLunes= (dia : Date)=> {
    if (dia.getDay() > 1) {
        return dia.getDate() - offsetLunes(dia.getDay(), 1);
    }
    if (dia.getDay() < 1) return dia.getDate() + 1;
    return dia.getDate();
}

export const esBisiesto= (year : number)=> {
    if (year % 400== 0) {
        return true;
    }
    if (year % 4== 0 && year % 100!= 0) {
        return true;
    }
    return false;
}

export const diasDelMes= (mes : number)=> {
    switch (mes) {
        case 0:
        case 2:
        case 4:
        case 6:
        case 7:
        case 9:
        case 11:
            return 31;
        case 3:
        case 5:
        case 8:
        case 10:
            return 30;
        case 1:
            return 28;
    }
}

/*
export const calcularFecha= (fecha : Date)=> {
    if (fecha.getMonth()== 1) {
        if (fecha.getDate() > 28) {
            
        }
        if (fecha.getDate() > 27) {

        }

    }

}

*/
