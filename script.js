
// ========================================
// SISTEMA DE GESTION DE TURNOS MEDICOS
// ========================================

// Obtener elementos del HTML
const formulario = document.getElementById("formTurno");
const nombre = document.getElementById("nombre");
const fecha = document.getElementById("fecha");
const horario = document.getElementById("horario");
const especialidad = document.getElementById("especialidad");
const mensaje = document.getElementById("mensaje");

const apertura = document.getElementById("apertura");
const cierre = document.getElementById("cierre");
const btnConfigurar = document.getElementById("btnConfigurar");

const listaTurnos = document.getElementById("listaTurnos");
const totalTurnos = document.getElementById("totalTurnos");

// ========================================
// VARIABLES Y ALMACENAMIENTO
// ========================================

let turnos = [];
let configuracion = {
    apertura: "08:00",
    cierre: "12:00"
};

try {
    turnos = JSON.parse(localStorage.getItem("turnosMedicos")) || [];
    configuracion = {
        ...configuracion,
        ...(JSON.parse(localStorage.getItem("configuracionConsultorio")) || {})
    };

    if (!Array.isArray(turnos) ||
        !turnos.every(t =>
            t &&
            typeof t.id === "string" &&
            typeof t.nombre === "string" &&
            typeof t.fecha === "string" &&
            typeof t.horario === "string" &&
            typeof t.especialidad === "string"
        )) {
        throw new Error("Datos de turnos inválidos");
    }

    if (!validarConfiguracion(configuracion.apertura, configuracion.cierre)) {
        configuracion = { apertura: "08:00", cierre: "12:00" };
    }
} catch (error) {
    turnos = [];
    configuracion = { apertura: "08:00", cierre: "12:00" };
    mensaje.textContent = "No se pudieron recuperar los datos guardados.";
    mensaje.className = "error";
}

// ========================================
// GUARDAR DATOS
// ========================================

function guardarDatos() {
    try {
        localStorage.setItem("turnosMedicos", JSON.stringify(turnos));
        localStorage.setItem(
            "configuracionConsultorio",
            JSON.stringify(configuracion)
        );
        return true;
    } catch (error) {
        mostrarMensaje("Error al guardar los datos.", "error");
        return false;
    }
}

// ========================================
// FECHA ACTUAL
// ========================================

function obtenerFechaActual() {
    const hoy = new Date();

    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, "0");
    const dia = String(hoy.getDate()).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;
}

// Evitar fechas anteriores a hoy
fecha.min = obtenerFechaActual();
fecha.value = obtenerFechaActual();

// ========================================
// CONFIGURAR HORARIO DEL CONSULTORIO
// ========================================

function validarConfiguracion(horaInicio, horaFin) {
    return (
        /^\d{2}:\d{2}$/.test(horaInicio) &&
        /^\d{2}:\d{2}$/.test(horaFin) &&
        horaInicio >= "00:00" &&
        horaInicio <= "23:30" &&
        horaFin <= "23:59" &&
        horaFin > horaInicio &&
        (convertirMinutos(horaFin) - convertirMinutos(horaInicio)) % 30 === 0
    );
}

function convertirMinutos(hora) {
    const [horas, minutos] = hora.split(":").map(Number);
    return horas * 60 + minutos;
}

function aplicarConfiguracion() {
    apertura.value = configuracion.apertura;
    cierre.value = configuracion.cierre;
}

btnConfigurar.addEventListener("click", function () {

    const nuevaApertura = apertura.value;
    const nuevoCierre = cierre.value;

    if (!validarConfiguracion(nuevaApertura, nuevoCierre)) {
        mostrarMensaje(
            "El horario de cierre debe ser posterior a la apertura y el intervalo debe ser múltiplo de 30 minutos.",
            "error"
        );
        aplicarConfiguracion();
        return;
    }

    // No permitir modificar el horario si existen turnos
    // fuera del nuevo horario de atención.
    const hayTurnosFueraDeHorario = turnos.some(turno => {
        return (
            turno.horario < nuevaApertura ||
            turno.horario >= nuevaCierre
        );
    });

    if (hayTurnosFueraDeHorario) {
        mostrarMensaje(
            "No se puede modificar el horario porque existen turnos fuera del nuevo horario de atención.",
            "error"
        );
        aplicarConfiguracion();
        return;
    }

    const configuracionAnterior = { ...configuracion };

    configuracion = {
        apertura: nuevaApertura,
        cierre: nuevoCierre
    };

    if (!guardarDatos()) {
        configuracion = configuracionAnterior;
        aplicarConfiguracion();
        return;
    }

    generarHorarios();

    mostrarMensaje("Horario del consultorio actualizado correctamente.", "exito");
});

// ========================================
// GENERAR HORARIOS CADA 30 MINUTOS
// ========================================

function generarHorarios() {

    const fechaSeleccionada = fecha.value;

    horario.innerHTML = "";

    const opcionInicial = document.createElement("option");
    opcionInicial.value = "";
    opcionInicial.textContent = "Seleccione un horario";
    horario.appendChild(opcionInicial);

    if (!fechaSeleccionada) return;

    const inicio = convertirMinutos(configuracion.apertura);
    const fin = convertirMinutos(configuracion.cierre);

    const hoy = obtenerFechaActual();
    const esHoy = fechaSeleccionada === hoy;

    const ahora = new Date();
    const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();

    for (let minutos = inicio; minutos < fin; minutos += 30) {

        const horas = String(Math.floor(minutos / 60)).padStart(2, "0");
        const mins = String(minutos % 60).padStart(2, "0");

        const horaGenerada = `${horas}:${mins}`;

        // No mostrar horarios anteriores a la hora actual
        if (esHoy && minutos <= minutosActuales) {
            continue;
        }

        // Verificar si el horario ya está ocupado
        const ocupado = turnos.some(turno =>
            turno.fecha === fechaSeleccionada &&
            turno.horario === horaGenerada
        );

        const opcion = document.createElement("option");
        opcion.value = horaGenerada;

        if (ocupado) {
            opcion.textContent = `${horaGenerada} - OCUPADO`;
            opcion.disabled = true;
        } else {
            opcion.textContent = `${horaGenerada} - Disponible`;
        }

        horario.appendChild(opcion);
    }

    if (horario.options.length === 1) {
        const opcion = document.createElement("option");
        opcion.value = "";
        opcion.textContent = "No hay horarios disponibles";
        opcion.disabled = true;
        horario.appendChild(opcion);
    }
}

// Actualizar horarios al cambiar la fecha
fecha.addEventListener("change", function () {
    generarHorarios();
});

// ========================================
// MOSTRAR MENSAJES
// ========================================

function mostrarMensaje(texto, tipo) {
    mensaje.textContent = texto;
    mensaje.className = tipo;
}

// ========================================
// REGISTRAR UN TURNO
// ========================================

formulario.addEventListener("submit", function (e) {

    e.preventDefault();

    const nombrePaciente = nombre.value.trim();
    const fechaTurno = fecha.value;
    const horarioTurno = horario.value;
    const especialidadTurno = especialidad.value;

    // Validar campos obligatorios
    if (
        !nombrePaciente ||
        !fechaTurno ||
        !horarioTurno ||
        !especialidadTurno
    ) {
        mostrarMensaje("Complete todos los campos obligatorios.", "error");
        return;
    }

    // Validar fecha
    if (fechaTurno < obtenerFechaActual()) {
        mostrarMensaje("No se pueden reservar fechas anteriores a hoy.", "error");
        return;
    }

    // Validar que el horario pertenezca al consultorio
    const minutosTurno = convertirMinutos(horarioTurno);
    const minutosInicio = convertirMinutos(configuracion.apertura);
    const minutosFin = convertirMinutos(configuracion.cierre);

    if (
        minutosTurno < minutosInicio ||
        minutosTurno >= minutosFin ||
        (minutosTurno - minutosInicio) % 30 !== 0
    ) {
        mostrarMensaje("El horario seleccionado no es válido.", "error");
        generarHorarios();
        return;
    }

    // Validar que no sea una hora pasada del día actual
    if (fechaTurno === obtenerFechaActual()) {
        const ahora = new Date();
        const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();

        if (minutosTurno <= minutosActuales) {
            mostrarMensaje("No se pueden reservar horarios que ya pasaron.", "error");
            generarHorarios();
            return;
        }
    }

    // VERIFICAR DUPLICADOS
    const existeTurno = turnos.some(turno =>
        turno.fecha === fechaTurno &&
        turno.horario === horarioTurno
    );

    if (existeTurno) {
        mostrarMensaje(
            "Este horario ya está ocupado. Seleccione otro horario.",
            "error"
        );
        generarHorarios();
        return;
    }

    // Crear turno
    const nuevoTurno = {
        id: crypto.randomUUID(),
        nombre: nombrePaciente,
        fecha: fechaTurno,
        horario: horarioTurno,
        especialidad: especialidadTurno
    };

    turnos.push(nuevoTurno);

    if (!guardarDatos()) {
        turnos.pop();
        return;
    }

    // Actualizar panel
    mostrarTurnos();
    generarHorarios();

    // Limpiar formulario
    nombre.value = "";
    especialidad.value = "";
    horario.value = "";

    mostrarMensaje("¡Turno registrado correctamente!", "exito");
});

// ========================================
// MOSTRAR TURNOS REGISTRADOS
// ========================================

function mostrarTurnos() {

    listaTurnos.innerHTML = "";

    totalTurnos.textContent = turnos.length;

    if (turnos.length === 0) {

        const vacio = document.createElement("p");
        vacio.className = "vacio";
        vacio.textContent = "Todavía no hay turnos registrados.";

        listaTurnos.appendChild(vacio);
        return;
    }

    // Ordenar por fecha y horario
    const turnosOrdenados = [...turnos].sort((a, b) => {
        return (
            a.fecha.localeCompare(b.fecha) ||
            a.horario.localeCompare(b.horario)
        );
    });

    turnosOrdenados.forEach(turno => {

        const tarjeta = document.createElement("div");
        tarjeta.className = "turno";

        const datos = document.createElement("div");
        datos.className = "datos-turno";

        const titulo = document.createElement("h3");
        titulo.textContent = turno.nombre;

        const fechaTexto = document.createElement("p");
        fechaTexto.textContent = "📅 Fecha: " + formatearFecha(turno.fecha);

        const horarioTexto = document.createElement("p");
        horarioTexto.textContent = "🕒 Horario: " + turno.horario;

        const especialidadTexto = document.createElement("p");
        especialidadTexto.textContent = "🩺 Especialidad: " + turno.especialidad;

        datos.appendChild(titulo);
        datos.appendChild(fechaTexto);
        datos.appendChild(horarioTexto);
        datos.appendChild(especialidadTexto);

        const botonEliminar = document.createElement("button");
        botonEliminar.className = "btn-eliminar";
        botonEliminar.textContent = "Eliminar";

        botonEliminar.addEventListener("click", function () {
            eliminarTurno(turno.id);
        });

        tarjeta.appendChild(datos);
        tarjeta.appendChild(botonEliminar);

        listaTurnos.appendChild(tarjeta);
    });
}

// ========================================
// FORMATEAR FECHA
// ========================================

function formatearFecha(fechaTexto) {

    const [anio, mes, dia] = fechaTexto.split("-").map(Number);

    const fechaLocal = new Date(anio, mes - 1, dia);

    return fechaLocal.toLocaleDateString("es-AR");
}

// ========================================
// ELIMINAR TURNO
// ========================================

function eliminarTurno(id) {

    const turno = turnos.find(t => t.id === id);

    if (!turno) return;

    const confirmar = confirm(
        `¿Está seguro de eliminar el turno de ${turno.nombre}?`
    );

    if (!confirmar) return;

    const turnosAnteriores = [...turnos];

    turnos = turnos.filter(t => t.id !== id);

    if (!guardarDatos()) {
        turnos = turnosAnteriores;
        return;
    }

    mostrarTurnos();
    generarHorarios();

    mostrarMensaje(
        "Turno eliminado correctamente. El horario está disponible nuevamente.",
        "exito"
    );
}

// ========================================
// INICIALIZAR SISTEMA
// ========================================

aplicarConfiguracion();
mostrarTurnos();
generarHorarios();
