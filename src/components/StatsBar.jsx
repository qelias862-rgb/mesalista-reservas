import { memo, useMemo } from 'react';
import PropTypes from 'prop-types';
import { DEMAND_LEVELS, STATUS } from '../constants/config';
import { nowMinutes, timeToMinutes, todayISO } from '../utils/dateUtils';
import { getDayLoad } from '../utils/reservationUtils';
import { DemandMeter } from './DemandMeter';
import { reservationShape } from '../types';

function StatsBar({ date, dayList, now }) {
  const stats = useMemo(() => {
    const load = getDayLoad(dayList);
    const isToday = date === todayISO(now);
    const upcoming = dayList
      .filter((r) => r.status === STATUS.CONFIRMED && (!isToday || timeToMinutes(r.time) >= nowMinutes(now)))
      .sort((a, b) => a.time.localeCompare(b.time))[0];
    return { load, upcoming };
  }, [date, dayList, now]);

  return (
    <dl className="stats">
      <div className="stat">
        <dt>Reservas</dt>
        <dd>{stats.load.count}</dd>
      </div>
      <div className="stat">
        <dt>Comensales</dt>
        <dd>{stats.load.covers}</dd>
      </div>
      <div className="stat">
        <dt>Ocupación en horas pico</dt>
        <dd>
          {Math.round(stats.load.ratio * 100)}%
          <span className="stat__level"><DemandMeter level={stats.load.level} /> {DEMAND_LEVELS[stats.load.level].label}</span>
        </dd>
      </div>
      <div className="stat">
        <dt>Próxima llegada</dt>
        <dd>{stats.upcoming ? <>{stats.upcoming.time}<span className="stat__sub">{stats.upcoming.name}</span></> : '—'}</dd>
      </div>
    </dl>
  );
}

StatsBar.propTypes = {
  date: PropTypes.string.isRequired,
  dayList: PropTypes.arrayOf(reservationShape).isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
};

export default memo(StatsBar);
