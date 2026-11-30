// The "New driver" rule, kept in one place so every screen agrees

export const NEW_DRIVER_RIDES = 3; // A driver with fewer completed rides than this is still "new"

// "New driver" until three rides are completed; after that an unrated driver is simply "No ratings yet".
// If the server did not send the count we stay neutral rather than wrongly calling an experienced driver new.
export const driverEmptyLabel = (driver) => {
  const completed = driver?.completedRides; // Rides finished with passengers
  if (completed === undefined || completed === null) return 'No ratings yet';
  return completed < NEW_DRIVER_RIDES ? 'New driver' : 'No ratings yet';
};

// "1 completed ride" / "5 completed rides"
export const completedRidesLabel = (count) => `${count} completed ${count === 1 ? 'ride' : 'rides'}`;
