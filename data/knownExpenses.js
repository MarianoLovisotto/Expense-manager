const savedKnownExpenses = localStorage.getItem("knownExpenses");

export let knownExpenses = savedKnownExpenses 
?
JSON.parse(savedKnownExpenses):
{};

export function saveKnownExpenses() {

    localStorage.setItem("knownExpenses", JSON.stringify(knownExpenses));
}

export function addKnownExpense(name, category){

    knownExpenses[name] = {
        category
    };

    saveKnownExpenses();
}