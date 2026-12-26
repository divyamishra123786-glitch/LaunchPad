export function createInitialSessionState(items = []) {
  return {
    queue: items,
    index: 0,
    revealed: false,
    results: [],
  };
}

export function dsaSessionReducer(state, action) {
  switch (action.type) {
    case 'LOAD_QUEUE': {
      return createInitialSessionState(action.items || []);
    }
    case 'TOGGLE_REVEAL': {
      return { ...state, revealed: !state.revealed };
    }
    case 'RECORD_GRADE': {
      const current = state.queue[state.index];
      if (!current) return state;
      const nextIndex = state.index + 1;
      return {
        ...state,
        index: nextIndex,
        revealed: false,
        results: [
          ...state.results,
          {
            id: current.problem._id,
            title: current.problem.title,
            grade: action.grade,
            intervalDays: action.intervalDays,
          },
        ],
      };
    }
    default:
      return state;
  }
}
