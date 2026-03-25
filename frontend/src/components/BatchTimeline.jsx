import React from 'react';
import AnomalyBadge from './AnomalyBadge';

const BatchTimeline = ({ journey }) => {
  const eventColors = {
    INTAKE: 'bg-teal-500',
    SEGREGATION_ENTRY: 'bg-purple-500',
    SEGREGATION_COMPLETE: 'bg-purple-600',
    PROCESSING: 'bg-purple-700',
    QC: 'bg-purple-800',
    DISPATCH: 'bg-blue-500',
    SALE: 'bg-blue-700'
  };

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="space-y-4">
      {journey.map((event, index) => (
        <div key={index} className="relative pl-8 pb-8 last:pb-0">
          {/* Timeline line */}
          {index < journey.length - 1 && (
            <div className="absolute left-3 top-8 bottom-0 w-0.5 bg-gray-300"></div>
          )}

          {/* Timeline dot */}
          <div className={`absolute left-0 top-1 w-6 h-6 rounded-full ${eventColors[event.event_type] || 'bg-gray-500'}`}></div>

          {/* Event card */}
          <div className={`bg-white rounded-lg shadow-md p-4 ${event.anomaly_flag ? 'border-2 border-amber-400' : ''}`}>
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="font-semibold text-lg">{event.event_type.replace(/_/g, ' ')}</h4>
                <p className="text-sm text-gray-600">{formatDate(event.timestamp)}</p>
              </div>
              <AnomalyBadge 
                anomaly_flag={event.anomaly_flag} 
                anomaly_reason={event.anomaly_reason}
              />
            </div>

            <div className="grid grid-cols-2 gap-4 mt-3">
              {event.facility && (
                <div>
                  <p className="text-xs text-gray-500">Facility</p>
                  <p className="text-sm font-medium">{event.facility}</p>
                </div>
              )}
              {event.worker && (
                <div>
                  <p className="text-xs text-gray-500">Worker</p>
                  <p className="text-sm font-medium">{event.worker}</p>
                </div>
              )}
              {event.input_weight_kg !== null && (
                <div>
                  <p className="text-xs text-gray-500">Input Weight</p>
                  <p className="text-sm font-medium">{event.input_weight_kg} kg</p>
                </div>
              )}
              {event.output_weight_kg !== null && (
                <div>
                  <p className="text-xs text-gray-500">Output Weight</p>
                  <p className="text-sm font-medium">{event.output_weight_kg} kg</p>
                </div>
              )}
              {event.loss_pct !== null && (
                <div>
                  <p className="text-xs text-gray-500">Loss %</p>
                  <p className="text-sm font-medium">{event.loss_pct.toFixed(2)}%</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default BatchTimeline;
