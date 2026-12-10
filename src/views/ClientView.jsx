import { useCallback, useEffect, useState } from 'react';
import Calendar from '../components/Calendar';
import ReservationForm from '../components/ReservationForm';
import ConfirmationCard from '../components/ConfirmationCard';
import { DemandLegend } from '../components/DemandMeter';
import { useReservationsContext } from '../context/ReservationsContext';
import { useToast } from '../context/ToastContext';
import { MAX_ADVANCE_DAYS, RESTAURANT } from '../constants/config';
import { addDays, todayISO } from '../utils/dateUtils';

export default function ClientView() {
  const { byDate, now, addReservation, cancelReservation } = useReservationsContext();
  const { push } = useToast();
  const today = todayISO(now);

  const [date, setDate] = useState(today);
  const [done, setDone] = useState(null);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    document.title = `Reserva tu mesa · ${RESTAURANT.name}`;
  }, []);

  const handleSubmit = async (values) => {
    const result = await addReservation(values);
    if (result.ok) {
      setDone(result.reservation);
      push('¡Listo! Tu reserva quedó confirmada.');
    }
    return result;
  };

  const startOver = useCallback(() => {
    setDone(null);
    setFormKey((k) => k + 1);
  }, []);

  const handleCancel = useCallback(
    async (id) => {
      const result = await cancelReservation(id);
      if (!result.ok) return push(result.message, 'error');
      push('Reserva cancelada. ¡Gracias por avisar!', 'info');
      return startOver();
    },
    [cancelReservation, push, startOver],
  );

  return (
    <div className="client">
      <section className="hero" aria-labelledby="h-hero">
        <p className="hero__eyebrow">{RESTAURANT.tagline}</p>
        <h1 id="h-hero">Reserva tu mesa en {RESTAURANT.name}</h1>
        <p className="hero__lead">Elige día, hora y cuántos son. Verás al instante si hay mesa: sin llamadas ni esperas.</p>
        <ol className="steps" aria-label="Pasos">
          <li><span>1</span> Fecha</li>
          <li><span>2</span> Hora y personas</li>
          <li><span>3</span> Tus datos</li>
        </ol>
      </section>

      <div className="client__grid">
        <section className="card" aria-label="Elige la fecha">
          <Calendar selectedDate={date} onSelect={setDate} byDate={byDate} minDate={today} maxDate={addDays(today, MAX_ADVANCE_DAYS)} showCounts={false} today={today} />
          <DemandLegend />
        </section>

        <section className="card card--form" aria-label="Datos de la reserva">
          {done ? (
            <ConfirmationCard reservation={done} onNew={startOver} onCancel={handleCancel} />
          ) : (
            <ReservationForm key={formKey} mode="cliente" date={date} onDateChange={setDate} onSubmit={handleSubmit} submitLabel="Confirmar reserva" />
          )}
        </section>
      </div>
    </div>
  );
}
