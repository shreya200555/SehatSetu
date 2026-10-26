export function getSymptomCheckerActions(onAskAnother, { emergency = false } = {}) {
  return [
    { label: 'Book an Appointment', to: '/patient/doctors', primary: true },
    { label: 'Find a Specialist', to: '/patient/doctors', primary: false },
    { label: 'My Appointments', to: '/patient/appointments', primary: false },
    {
      label: 'Ask Another Question',
      onClick: onAskAnother,
      disabled: emergency,
      primary: false,
    },
  ];
}