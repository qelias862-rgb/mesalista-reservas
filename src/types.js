import PropTypes from 'prop-types';

export const reservationShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  code: PropTypes.string,
  name: PropTypes.string.isRequired,
  phone: PropTypes.string,
  date: PropTypes.string.isRequired,
  time: PropTypes.string.isRequired,
  duration: PropTypes.number.isRequired,
  people: PropTypes.number.isRequired,
  tableId: PropTypes.string.isRequired,
  notes: PropTypes.string,
  status: PropTypes.string.isRequired,
});
