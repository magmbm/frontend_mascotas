import { useAuth } from 'react-oidc-context';
import { API_URL } from '../config/Api';
import { obtenerIdUsuarioGuardado, resolverIdUsuario } from '../utils/usuarioStorage';
import './Citas.css';
import { useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';

const SEMANAS = ["Esta Semana", "Próxima Semana", "En 3 Semanas", "En 4 Semanas"];
const ESPECIES = ["Perro", "Gato", "Hamster"];
const DIAS_POR_SEMANA = 5; // Lunes a Viernes

const esDiaHabil= (dia : number)=> {
    if (dia > 0 && dia < 5) 
        return true;
    return false;
}

const diaEsmayorQueHoy= (diaActual : number, index : number)=> {
    if ((diaActual + index) > diaActual) return true;
    return false;
}

const offsetLunes= (dia : number, offset : number)=> {
    if (dia - offset == 1) return offset;
    return offsetLunes(dia, offset + 1);

}

const encontrarLunes= (dia : Date)=> {
    if (dia.getDay() > 1) {
        return dia.getDate() - offsetLunes(dia.getDay(), 1);
    }
    if (dia.getDay() < 1) return dia.getDate() + 1;
    return dia.getDate();
}


const obtenerDiasSemana = (offsetSemanas: number): Date[] => {
    console.log("Offset");
    console.log(offsetSemanas);
    const hoy = new Date();
    if (offsetSemanas > 0) {
        //console.log("Hoy: " + hoy);
        //hoy.setHours(0, 0, 0, 0);

        //const diaActual = hoy.getDay();
        console.log("Encontrar lunes: ");
        const lunes= encontrarLunes(hoy);
        //console.log(encontrarLunes(hoy));

        return Array.from({ length: DIAS_POR_SEMANA }, (_, i) => {
            const fecha = new Date(hoy);
            //fecha.setDate(lunes + (offsetSemanas * 7)) + i);
            return fecha;
        });
    }
    console.log("Hoy: " + hoy);
    hoy.setHours(0, 0, 0, 0);

    const diaActual = hoy.getDay();


    return Array.from({ length: (DIAS_POR_SEMANA - diaActual) }, (_, i) => {
        const fecha = new Date(hoy);
        console.log("Index: " + i);
        console.log("Número del dia en el ciclo: " + (diaActual + i));
        if (diaEsmayorQueHoy(diaActual, i) && esDiaHabil(diaActual + i)) 
            console.log(hoy.getDate() + 1);
            fecha.setDate((hoy.getDate() + 1) + i );
            return fecha;
    });
};


const formatearDiaBoton = (fecha: Date): string => {
    const texto = fecha.toLocaleDateString("es-CL", {
        weekday: "long",
        day: "numeric",
        month: "short",
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
};

type ResultadoEnvio = { tipo: "ok" | "error"; texto: string } | null;

export const AgendarCitas: React.FC = () => {
    const auth = useAuth();
    const [nombreMascota, setNombreMascota] = useState("");
    const [especie, setEspecie] = useState("Perro");
    const [motivo, setMotivo] = useState("Atención General");
    const [etapa, setEtapa] = useState<number>(1);
    const [semana, setSemana] = useState(0);
    const [dia, setDia] = useState<number | null>(null);
    const [hora, setHora] = useState("09:00");
    const [enviando, setEnviando] = useState(false);
    const [resultado, setResultado] = useState<ResultadoEnvio>(null);

    const email = (auth.user?.profile.email as string) ?? "";
    const diasSemana = obtenerDiasSemana(semana);
    console.log("Dias Semana");
    console.log(diasSemana);
    console.log(dia);
    const fechaSeleccionada = dia !== null ? diasSemana[dia] : null;

    const seleccionarSemana = (offset: number) => {
        setSemana(offset);
        setDia(null);
        setResultado(null);
    };

    const agendar_cita = async () => {
        const token = auth.user?.access_token;

        if (!nombreMascota.trim()) {
            setResultado({ tipo: "error", texto: "Debes indicar el nombre de tu mascota." });
            setEtapa(0);
            return;
        }

        if (!fechaSeleccionada) {
            setResultado({ tipo: "error", texto: "Debes elegir un día para la atención." });
            return;
        }

        if (!/^\d{2}:\d{2}$/.test(hora)) {
            setResultado({ tipo: "error", texto: "Debes indicar una hora válida para la atención." });
            return;
        }

        setEnviando(true);
        setResultado(null);

        try {
            // fk_owner se toma del id_usuario guardado en localStorage.
            let idUsuario = obtenerIdUsuarioGuardado(email);

            if (idUsuario === null) {
                // Respaldo: si todavía no está guardado, lo resolvemos y guardamos.
                idUsuario = await resolverIdUsuario(token, email);
            }

            if (idUsuario === null) {
                setResultado({
                    tipo: "error",
                    texto: "No se pudo identificar tu id de usuario. Vuelve a iniciar sesión o contacta al administrador.",
                });
                return;
            }

            const anio = fechaSeleccionada.getFullYear();
            const mes = String(fechaSeleccionada.getMonth() + 1).padStart(2, "0");
            const diaMes = String(fechaSeleccionada.getDate()).padStart(2, "0");

            // Mismas columnas que valida la Lambda CRUDCita (COLUMNAS_CITA).
            const cita = {
                fecha_hora_cita: `${anio}-${mes}-${diaMes}T${hora}:00`,
                motivo_cita: motivo,
                nombre_mascota: nombreMascota.trim(),
                especie_mascota: especie,
                fk_owner: idUsuario,
                fk_vet: 1, // pendiente: se definirá en la BD
            };

            // El backend recibe Map<String, String>: el JSON de la cita va serializado
            // dentro de "mensaje" y la Lambda lo desenvuelve y valida.
            console.log(cita);
            const response = await fetch(`${API_URL}/api/citas/registrar`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    asunto: `Solicitud de cita - ${motivo}`,
                    mensaje: JSON.stringify(cita),
                }),
            }
            );

            if (!response.ok) {
                throw new Error(`Error ${response.status}: ${response.statusText}`);
            }

            // El backend responde ResponseEntity<String> con el messageId de SNS.
            const messageId = (await response.text()).trim();
            console.log("Cita enviada, messageId:", messageId);

            setResultado({
                tipo: "ok",
                texto: messageId
                    ? `Cita solicitada correctamente. ID del mensaje: ${messageId}`
                    : "Cita solicitada correctamente.",
            });
        } catch (err: any) {
            console.error("Error al agendar la cita:", err);
            setResultado({
                tipo: "error",
                texto: "No se pudo enviar la solicitud de cita. Intenta nuevamente.",
            });
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div className="citas-cont">
            {etapa === 0 ? (
                <>
                    <div className="citas-header">
                        <h2 className="titulo">Cuéntanos de tu mascota</h2>
                        <div className="btn-mascotas-cont">
                            {ESPECIES.map((opcion) => (
                                <button
                                    key={opcion}
                                    type="button"
                                    className={`btn btn-mascotas shadow ${especie === opcion ? "btn-cita-activo" : ""}`}
                                    onClick={() => setEspecie(opcion)}
                                >
                                    {opcion}
                                </button>
                            ))}
                        </div>
                        <p className="label label-nombre-mascota">Nombre de tu mascota</p>
                        <input
                            type="text"
                            id="nombre-mascota-input"
                            className="form-control"
                            placeholder="Ej. Firulais"
                            value={nombreMascota}
                            onChange={(e) => setNombreMascota(e.target.value)}
                        />
                    </div>

                    <div className="motivo-titulo">
                        <p id="titulo-lista">¿Cómo te podemos ayudar?</p>
                    </div>
                    <div className="list-cont">
                        <ul className="lista-motivos">
                            {[
                                "Atención General",
                                "Vacunación",
                                "Antiparasitario interno",
                                "Pack completo de examenes",
                                "Radiografias",
                                "Aplicación de microchip",
                            ].map((opcion) => (
                                <li key={opcion}>
                                    <button
                                        type="button"
                                        className={`btn btn-lista-motivos shadow ${motivo === opcion ? "btn-cita-activo" : ""}`}
                                        onClick={() => setMotivo(opcion)}
                                    >
                                        {opcion}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="cita-acciones">
                        <button
                            type="button"
                            className="btn btn-cita btn-cita-primario"
                            disabled={!nombreMascota.trim()}
                            onClick={() => {
                                setResultado(null);
                                setEtapa(1);
                            }}
                        >
                            Continuar
                        </button>
                    </div>
                </>
            ) : (
                <>
                    <div className="citas-header">
                        <h2 className="titulo">Elige una hora para la atención</h2>
                        <div className="btn-semanas-cont">
                            {SEMANAS.map((opcion, index) => (
                                <button
                                    key={opcion}
                                    type="button"
                                    className={`btn btn-fechas-semanas shadow ${semana === index ? "btn-cita-activo" : ""}`}
                                    onClick={() => seleccionarSemana(index)}
                                >
                                    {opcion}
                                </button>
                            ))}
                        </div>
                    </div>

                    <ul className="lista-fechas-cont">
                        {diasSemana.map((fecha, index) => (
                            <li key={fecha.toISOString()}>
                                <button
                                    type="button"
                                    className={`btn btn-lista-fechas ${dia === index ? "btn-cita-activo" : ""}`}
                                    onClick={() => {
                                        setDia(index);
                                        setResultado(null);
                                    }}
                                >
                                    {formatearDiaBoton(fecha)}
                                </button>
                            </li>
                        ))}
                    </ul>

                    <div className="cita-hora">
                        <label htmlFor="hora-cita">Hora de la atención</label>
                        <input
                            type="time"
                            id="hora-cita"
                            className="form-control"
                            value={hora}
                            onChange={(e) => {
                                setHora(e.target.value);
                                setResultado(null);
                            }}
                            required
                        />
                    </div>

                    {resultado && (
                        <p className={`cita-resultado ${resultado.tipo === "ok" ? "cita-resultado-ok" : "cita-resultado-error"}`}>
                            {resultado.texto}
                        </p>
                    )}

                    <div className="cita-acciones">
                        <button
                            type="button"
                            className="btn btn-cita"
                            disabled={enviando}
                            onClick={() => {
                                setResultado(null);
                                setEtapa(0);
                            }}
                        >
                            Volver
                        </button>
                        <button
                            type="button"
                            className="btn btn-cita btn-cita-primario"
                            disabled={enviando || !fechaSeleccionada || !hora}
                            onClick={agendar_cita}
                        >
                            {enviando ? "Enviando..." : "Agendar cita"}
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};
