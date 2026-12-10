import PropTypes from 'prop-types';

export default function Badge({ tone = 'neutral', children, title }) {
  return (
    <span className={`badge badge--${tone}`} title={title}>
      {children}
    </span>
  );
}

Badge.propTypes = {
  tone: PropTypes.oneOf(['neutral', 'ok', 'warn', 'danger', 'brand']),
  children: PropTypes.node.isRequired,
  title: PropTypes.string,
};
