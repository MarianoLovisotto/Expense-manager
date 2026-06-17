import { addKnownExpense } from "../data/knownExpenses.js";

export function renderExpenses(list, container, onDelete) {
    container.innerHTML = "";

    list.forEach(expense => {
        const li = document.createElement("li");
        li.textContent = `${expense.type} - $${expense.amount}`;
        const btnDelete = document.createElement("button")
        btnDelete.textContent = "X"

        btnDelete.addEventListener("click", () => {
            onDelete(expense.id)
        })
        

        li.appendChild(btnDelete)
        container.appendChild(li);
    });
}

export function renderAddForm(container, categories, knownExpenses, onSubmit, onCancel) {
    container.innerHTML = "";

    const categorySelect = document.createElement("select");

    categorySelect.style.display = "none";

    categories.forEach(category => { 

        const option = document.createElement("option");

        option.value = category;

        option.textContent = category;

        categorySelect.appendChild(option)
    })

    const inputType = document.createElement("input")
    inputType.placeholder = "Tipo"

    inputType.addEventListener("input", () =>{

        const normalized = inputType.value.trim().toLowerCase();

        const exists = knownExpenses[normalized];

        categorySelect.style.display = exists
        ?
        "none"
        :
        "block"


    })

    const inputAmount = document.createElement("input")
    inputAmount.type = "number"
    inputAmount.placeholder = "Monto"

    const btnCancel = document.createElement("button")
    btnCancel.textContent = "Cancelar"

    const btnConfirm = document.createElement("button")
    btnConfirm.textContent = "Confirmar"

    btnConfirm.addEventListener( "click", () => {
        const type = inputType.value;
        const amount = inputAmount.value;

        const normalized = inputType.value.trim().toLowerCase();
        const exists = knownExpenses[normalized];

        if(!type || !amount) return;

        const normalizedType = type.trim().toLowerCase();

        onSubmit({ type:normalizedType, amount});

        if(!exists) {
    
            addKnownExpense(normalizedType, categorySelect.value);
        }
        
    });


    btnCancel.addEventListener("click", () => {
        onCancel()
    })

    
    container.append(inputType, inputAmount, categorySelect, btnConfirm, btnCancel)
}